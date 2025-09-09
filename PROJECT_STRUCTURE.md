# LabelSense Project Structure

```
labelsense-textile-defect-detector/
├── 📁 Core Application
│   ├── app.py                 # Flask web application
│   ├── inference.py           # YOLOv8 inference engine
│   └── requirements.txt       # Python dependencies
│
├── 📁 Models & Data
│   ├── models/                # Pre-trained YOLOv8 models
│   │   ├── 8n.pt            # Standard detection model
│   │   └── 8s.pt            # Professional detection model
│   ├── data/                  # Training and test data
│   │   ├── raw/              # Original images
│   │   └── processed/        # Processed results
│   └── train/                # Training dataset for textile labels
│       ├── Images/          # Training images (456 textile label images)
│       ├── Labels/          # YOLO format labels
│       ├── images_processed/ # Augmented training data
│       └── train.csv        # Training metadata
│
├── 📁 Web Interface
│   ├── templates/             # HTML templates
│   │   ├── dashboard.html    # Main application interface
│   │   ├── login.html        # Authentication page
│   │   └── index.html        # Landing page
│   └── static/               # Static assets
│       ├── css/style.css     # Styling
│       └── js/main.js        # JavaScript functionality
│
├── 📁 User Data
│   ├── uploads/               # User uploaded images
│   └── outputs/               # Processed results
│
├── 📁 Documentation
│   ├── imgs/                  # Documentation images
│   │   ├── Video_demo.mkv    # Application demo
│   │   └── *.png             # Metrics and charts
│   ├── docs/                  # Additional documentation
│   └── notebook.ipynb        # Development notebook
│
├── 📁 Deployment
│   ├── Dockerfile            # Container configuration
│   ├── docker-compose.yml    # Multi-container setup
│   └── .gitignore           # Git ignore rules
│
└── 📁 Project Files
    ├── README.md             # Project documentation
    ├── LICENSE               # MIT License
    ├── CONTRIBUTING.md       # Contribution guidelines
    └── PROJECT_STRUCTURE.md  # This file
```

## Key Directories

### `/models/`
Contains the pre-trained YOLOv8 models for textile defect detection:
- `8n.pt`: Standard model for fast detection of printing errors, stains, and structural flaws
- `8s.pt`: Professional model for high accuracy defect classification

### `/templates/`
Flask HTML templates for the textile defect detection interface:
- Modern, responsive design for quality control workflows
- Interactive dashboard with real-time defect detection
- User authentication for secure access
- Analytics and visualization components

### `/static/`
Frontend assets:
- CSS styling with modern design
- JavaScript for interactive features
- Font Awesome icons

### `/uploads/` & `/outputs/`
User data directories for textile label processing:
- Uploaded textile label images are stored in `/uploads/`
- Processed results with defect annotations are saved to `/outputs/`
- Both directories are gitignored for user privacy

### `/imgs/`
Documentation assets:
- Demo video showcasing textile defect detection capabilities
- Performance metrics and training charts (confusion matrix, evaluation metrics)
- Project logo and branding materials

## File Descriptions

| File | Purpose |
|------|---------|
| `app.py` | Main Flask application with routing and API endpoints for textile defect detection |
| `inference.py` | YOLOv8 inference engine with custom NMS for defect classification |
| `requirements.txt` | Python package dependencies |
| `Dockerfile` | Container configuration for deployment |
| `docker-compose.yml` | Multi-container orchestration |
| `README.md` | Comprehensive project documentation |
| `LICENSE` | MIT License for open source distribution |
| `CONTRIBUTING.md` | Guidelines for contributors |
| `.gitignore` | Git ignore rules for clean repository |
| `notebook.ipynb` | Development notebook with model training and evaluation |

## Development Workflow

1. **Local Development**: Run `python app.py` for development server
2. **Testing**: Use pytest for unit testing
3. **Deployment**: Use Docker for containerized deployment
4. **Documentation**: Update README.md for new features
5. **Contributing**: Follow CONTRIBUTING.md guidelines
