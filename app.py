from flask import Flask, render_template, request, redirect, url_for, flash, session, send_from_directory, jsonify
import os
from werkzeug.utils import secure_filename
from functools import wraps
from inference import inference, MODEL_CONFIGS

app = Flask(__name__)
app.secret_key = 'your-secret-key-here'  # Change this to a secure secret key

# Configure upload folder
UPLOAD_FOLDER = 'uploads'
OUTPUT_FOLDER = 'outputs'
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg'}

app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['OUTPUT_FOLDER'] = OUTPUT_FOLDER

# Create upload and output folders if they don't exist
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(OUTPUT_FOLDER, exist_ok=True)

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'logged_in' not in session:
            return redirect(url_for('login'))
        return f(*args, **kwargs)
    return decorated_function

@app.route('/')
@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        username = request.form['username']
        password = request.form['password']
        
        if username == 'admin' and password == 'admin':
            session['logged_in'] = True
            return redirect(url_for('dashboard'))
        else:
            flash('Invalid credentials')
            return render_template('login.html')
    return render_template('login.html')

@app.route('/dashboard')
@login_required
def dashboard():
    return render_template('dashboard.html')

@app.route('/detect', methods=['POST'])
@login_required
def detect():
    if 'files[]' not in request.files:
        return jsonify({'error': 'No files provided'}), 400
        
    files = request.files.getlist('files[]')
    conf_threshold = float(request.form.get('conf_threshold', 0.5))
    model_type = request.form.get('model_type', 'standard')
    
    # Validate model type
    if model_type not in MODEL_CONFIGS:
        return jsonify({'error': 'Invalid model type'}), 400
    
    # Calculate required credits
    num_images = len(files)
    credits_per_image = MODEL_CONFIGS[model_type]['credits']
    total_credits_needed = num_images * credits_per_image
    
    # Check user credits here...
    
    results = []
    for file in files:
        if file and allowed_file(file.filename):
            filename = secure_filename(file.filename)
            filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
            file.save(filepath)
            
            output_filename = f"output_{filename}"
            output_path = os.path.join(app.config['OUTPUT_FOLDER'], output_filename)
            
            confidence, boxes = inference(
                filepath, 
                output_path=output_path,
                conf_threshold=conf_threshold,
                model_type=model_type
            )
            
            results.append({
                'output': output_filename,
                'confidence': confidence,
                'boxes': boxes
            })
            
    return jsonify({
        'results': results,
        'credits_used': total_credits_needed
    })

@app.route('/models', methods=['GET'])
def get_models():
    """Return available model configurations"""
    return jsonify(MODEL_CONFIGS)

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('login'))

@app.route('/uploads/<filename>')
@login_required
def uploaded_file(filename):
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)

@app.route('/outputs/<filename>')
@login_required
def output_file(filename):
    return send_from_directory(app.config['OUTPUT_FOLDER'], filename)

if __name__ == '__main__':
    app.run(debug=True) 