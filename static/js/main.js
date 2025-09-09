let currentImages = new Map(); // Images with their file + original/processed sources
let confidenceThreshold = 0.5;
let selectedModel = 'standard';
let lastResults = null;
let allDetections = new Map(); // Stores detection info per image
let credits = 20; // Initial credits
let isComparisonMode = false;

// DOM Elements
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const detectBtn = document.getElementById('detect-btn');
const mainImageContainer = document.getElementById('main-image-container');
const thumbnailGrid = document.getElementById('thumbnail-grid');

// File handling
function handleFiles(files) {
    console.log('Handling files:', files.length);
    
    Array.from(files).forEach(file => {
        if (file.type.startsWith('image/')) {
            const imageId = `image-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            const reader = new FileReader();
            
            reader.onload = function(e) {
                currentImages.set(imageId, {
                    file: file,
                    original: e.target.result,
                    processed: null
                });
                
                console.log('Added image:', imageId);
                console.log('Current images count:', currentImages.size);
                
                updateThumbnails();
                updateStats();
                updateDetectButtonVisibility();
                
                if (currentImages.size === 1) {
                    showMainImage(imageId);
                }
            };
            
            reader.readAsDataURL(file);
        }
    });
}

// Update thumbnails
function updateThumbnails() {
    console.log('Updating thumbnails. Total images:', currentImages.size);
    thumbnailGrid.innerHTML = '';
    
    currentImages.forEach((imageData, imageId) => {
        const thumb = document.createElement('div');
        thumb.className = 'thumbnail';
        thumb.dataset.imageId = imageId;
        
        const img = document.createElement('img');
        img.src = imageData.original;
        img.alt = 'Thumbnail';
        
        thumb.appendChild(img);
        thumbnailGrid.appendChild(thumb);
        
        thumb.addEventListener('click', () => {
            document.querySelectorAll('.thumbnail').forEach(t => t.classList.remove('active'));
            thumb.classList.add('active');
            showMainImage(imageId);
        });
    });
}

// Drag and drop handlers
dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
});

dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('dragover');
});

dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    const files = e.dataTransfer.files;
    console.log('Dropped files:', files.length);
    handleFiles(files);
    updateDetectButtonVisibility();
});

fileInput.addEventListener('change', function() {
    console.log('Files selected:', this.files.length);
    handleFiles(this.files);
    updateDetectButtonVisibility();
});

// Model selection handling
document.addEventListener('DOMContentLoaded', () => {
    // Model selection handling
    const modelButtons = document.querySelectorAll('.select-model-btn');
    const detectBtn = document.getElementById('detect-btn');
    
    // Initialize detect button visibility
    if (detectBtn) {
        detectBtn.style.display = currentImages.size > 0 ? 'inline-flex' : 'none';
        detectBtn.classList.toggle('visible', currentImages.size > 0);
    }
    
    modelButtons.forEach(button => {
        button.addEventListener('click', function() {
            const modelType = this.getAttribute('data-model');
            selectedModel = modelType;
            
            document.querySelectorAll('.model-card').forEach(card => {
                const btn = card.querySelector('.select-model-btn');
                if (card.getAttribute('data-model') === modelType) {
                    card.classList.add('selected');
                    btn.classList.add('active');
                    btn.innerHTML = '<i class="fas fa-check-circle"></i> Selected';
                } else {
                    card.classList.remove('selected');
                    btn.classList.remove('active');
                    btn.innerHTML = '<i class="fas fa-circle"></i> Select';
                }
            });
        });
    });
    
    // Initialize other UI elements
    updateCreditsDisplay();
    updateStats();
});

// Confidence slider handling (if you have one)
document.addEventListener('DOMContentLoaded', () => {
  const confidenceSlider = document.getElementById('confidence-slider');
  if (confidenceSlider) {
    confidenceSlider.addEventListener('input', function (e) {
      const value = e.target.value;
      confidenceThreshold = value / 100;
      document.getElementById('confidence-value').textContent = `${value}%`;
      console.log('Confidence threshold changed to:', confidenceThreshold);
      if (allDetections.size > 0) {
        console.log('Applying new threshold to existing detections');
        applyConfidenceThreshold();
      }
    });
  }
});

// Detect defects function
function detectDefects() {
    const detectBtn = document.getElementById('detect-btn');
    if (!detectBtn) return;
    
    if (currentImages.size === 0) {
        alert('Please upload images first');
        detectBtn.style.display = 'none';
        return;
    }
    
    const numImages = currentImages.size;
    const creditsNeeded = selectedModel === 'professional' ? numImages * 0.2 : numImages * 0.1;
    
    if (!deductCredits(creditsNeeded)) {
        alert('Not enough credits');
        return;
    }
    
    const loadingOverlay = document.getElementById('loading-overlay');
    loadingOverlay.style.display = 'flex';
    
    const formData = new FormData();
    formData.append('conf_threshold', confidenceThreshold);
    formData.append('model_type', selectedModel);
    
    currentImages.forEach((imageData, imageId) => {
        formData.append('files[]', imageData.file);
    });
    
    detectBtn.disabled = true;
    detectBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Processing...';
    
    fetch('/detect', {
        method: 'POST',
        body: formData
    })
    .then(response => {
        if (!response.ok) throw new Error('Network response was not ok');
        return response.json();
    })
    .then(data => {
        console.log('Detection response:', data);
        lastResults = data.results;
        
        // Store detection info per image
        lastResults.forEach((result, index) => {
            const imageId = Array.from(currentImages.keys())[index];
            if (currentImages.has(imageId)) {
                currentImages.get(imageId).processed = `/outputs/${result.output}`;
                allDetections.set(imageId, {
                    boxes: result.boxes || [],
                    confidence: result.confidence,
                    output: result.output
                });
                console.log(`Stored detections for image ${imageId}:`, result.boxes);
            }
        });
        
        // Update display and stats
        updateStats();
        
        const activeThumb = document.querySelector('.thumbnail.active');
        if (activeThumb) {
            showMainImage(activeThumb.dataset.imageId);
        }
        
        updateThumbnails();
        loadingOverlay.style.display = 'none';
        detectBtn.disabled = false;
        detectBtn.innerHTML = '<i class="fas fa-search"></i> Detect Defects';
    })
    .catch(error => {
        console.error('Error:', error);
        alert('Error processing images');
        loadingOverlay.style.display = 'none';
        detectBtn.disabled = false;
        detectBtn.innerHTML = '<i class="fas fa-search"></i> Detect Defects';
    });
}

// Update statistics
function updateStats() {
    const totalImages = currentImages.size;
    let defectCount = 0;
    
    allDetections.forEach((detection) => {
        if (detection.boxes && detection.boxes.length > 0) {
            defectCount++;
        }
    });
    
    // Update stats in the UI
    document.getElementById('total-images').textContent = totalImages;
    document.getElementById('defect-images').textContent = defectCount;
    
    console.log(`Stats updated - Total: ${totalImages}, Defects: ${defectCount}`);
}

function applyConfidenceThreshold() {
  console.log('Applied new confidence threshold:', confidenceThreshold);
}

function deductCredits(amount) {
  if (credits < amount) {
    return false;
  }
  credits -= amount;
  updateCreditsDisplay();
  return true;
}

function updateCreditsDisplay() {
  const creditsDisplay = document.getElementById('credits-display');
  if (creditsDisplay) {
    creditsDisplay.textContent = credits.toFixed(1);
  }
}

// Show main image with detections
function showMainImage(imageId) {
    const imageData = currentImages.get(imageId);
    const detections = allDetections.get(imageId);
    
    if (!imageData) return;
    
    const mainContainer = document.getElementById('image-comparison');
    mainContainer.innerHTML = '';
    
    if (isComparisonMode && imageData.processed) {
        // Show comparison view
        mainContainer.innerHTML = `
            <div class="comparison-container">
                <img src="${imageData.original}" alt="Original" class="original-image">
                <div class="comparison-slider" style="left: 50%;">
                    <img src="${imageData.processed}" alt="Processed" class="processed-image">
                </div>
                <div class="slider-handle"></div>
            </div>
        `;
        
        initializeComparisonSlider();
    } else {
        // Show single image with detections
        const container = document.createElement('div');
        container.className = 'image-container';
        
        const img = document.createElement('img');
        img.src = imageData.processed || imageData.original;
        img.alt = 'Main Image';
        img.className = 'main-image';
        
        container.appendChild(img);
        
        // Draw boxes if we have detections
        if (detections && detections.boxes) {
            const boxesContainer = document.createElement('div');
            boxesContainer.className = 'detection-boxes';
            
            detections.boxes.forEach(box => {
                if (box.confidence >= confidenceThreshold) {
                    const boxElement = document.createElement('div');
                    boxElement.className = 'detection-box';
                    boxElement.style.left = `${box.x1}%`;
                    boxElement.style.top = `${box.y1}%`;
                    boxElement.style.width = `${box.x2 - box.x1}%`;
                    boxElement.style.height = `${box.y2 - box.y1}%`;
                    
                    const label = document.createElement('div');
                    label.className = 'detection-label';
                    label.textContent = `${box.label} (${Math.round(box.confidence * 100)}%)`;
                    
                    boxElement.appendChild(label);
                    boxesContainer.appendChild(boxElement);
                }
            });
            
            container.appendChild(boxesContainer);
        }
        
        mainContainer.appendChild(container);
    }
}

// Toggle comparison mode
function toggleComparison() {
  isComparisonMode = !isComparisonMode;
  const activeThumb = document.querySelector('.thumbnail.active');
  if (activeThumb) {
    showMainImage(activeThumb.dataset.imageId);
  }
}

// Initialize comparison slider
function initializeComparisonSlider() {
  const slider = document.querySelector('.comparison-slider');
  const container = document.querySelector('.comparison-container');
  
  if (!slider || !container) return;
  
  let isDragging = false;
  
  const move = (e) => {
    if (!isDragging) return;
    
    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = (x / rect.width) * 100;
    
    slider.style.left = `${Math.min(Math.max(percentage, 0), 100)}%`;
  };
  
  slider.addEventListener('mousedown', () => isDragging = true);
  window.addEventListener('mousemove', move);
  window.addEventListener('mouseup', () => isDragging = false);
}

// Add CSS for detection boxes
const style = document.createElement('style');
style.textContent = `
    .image-container {
        position: relative;
        display: inline-block;
    }
    
    .detection-boxes {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
    }
    
    .detection-box {
        position: absolute;
        border: 2px solid #ff6b6b;
        background-color: rgba(255, 107, 107, 0.2);
    }
    
    .detection-label {
        position: absolute;
        top: -25px;
        left: 0;
        background-color: #ff6b6b;
        color: white;
        padding: 2px 6px;
        border-radius: 3px;
        font-size: 12px;
        white-space: nowrap;
    }
`;
document.head.appendChild(style);

// Download functionality
function downloadImage() {
    const activeThumb = document.querySelector('.thumbnail.active');
    if (!activeThumb) {
        alert('Please select an image first');
        return;
    }
    
    const imageId = activeThumb.dataset.imageId;
    const imageData = currentImages.get(imageId);
    
    if (!imageData) return;
    
    // Create a download link
    const link = document.createElement('a');
    link.download = `processed_${imageData.file.name}`;
    
    // If we have a processed image, download that, otherwise download original
    const imagePath = imageData.processed || imageData.original;
    
    if (imagePath.startsWith('data:')) {
        // For data URLs (original images)
        link.href = imagePath;
        link.click();
    } else {
        // For processed images (from server)
        fetch(imagePath)
            .then(response => response.blob())
            .then(blob => {
                const url = window.URL.createObjectURL(blob);
                link.href = url;
                link.click();
                window.URL.revokeObjectURL(url);
            })
            .catch(error => {
                console.error('Download error:', error);
                alert('Error downloading image');
            });
    }
}

// Add this helper function to manage detect button visibility
function updateDetectButtonVisibility() {
    const detectBtn = document.getElementById('detect-btn');
    if (detectBtn) {
        detectBtn.style.display = currentImages.size > 0 ? 'inline-flex' : 'none';
        detectBtn.classList.toggle('visible', currentImages.size > 0);
    }
}