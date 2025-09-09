from ultralytics import YOLO
import cv2
import torch
import numpy as np

# Global storage for detections and model configurations
stored_detections = {}
MODEL_CONFIGS = {
    'standard': {
        'path': 'models/8n.pt',
        'name': 'Standard Detection',
        'description': 'Fast and efficient detection suitable for most cases',
        'speed': 'Fast (0.5-1s per image)',
        'accuracy': 'Good accuracy for clear defects',
        'credits': 0.1,  # Credits per image
    },
    'professional': {
        'path': 'models/8s.pt',
        'name': 'Professional Detection',
        'description': 'High-precision detection for challenging cases',
        'speed': 'Standard (1-2s per image)',
        'accuracy': 'Superior accuracy, better at subtle defects',
        'credits': 0.2,  # Credits per image
    }
}

def calculate_iou(box1, box2):
    """Calculate IoU between two boxes"""
    # Calculate intersection
    x1 = max(box1[0], box2[0])
    y1 = max(box1[1], box2[1])
    x2 = min(box1[2], box2[2])
    y2 = min(box1[3], box2[3])
    
    intersection = max(0, x2 - x1) * max(0, y2 - y1)
    
    # Calculate union
    box1_area = (box1[2] - box1[0]) * (box1[3] - box1[1])
    box2_area = (box2[2] - box2[0]) * (box2[3] - box2[1])
    union = box1_area + box2_area - intersection
    
    return intersection / union if union > 0 else 0

def custom_nms(boxes, scores, classes, iou_threshold):
    """Custom NMS implementation"""
    # Get indices sorted by score in descending order
    indices = sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)
    keep = []
    
    while indices:
        # Keep the box with highest score
        current = indices.pop(0)
        keep.append(current)
        
        # Check remaining boxes
        remaining = []
        for idx in indices:
            # Only compare boxes of the same class
            if classes[idx] != classes[current]:
                remaining.append(idx)
                continue
                
            # Calculate IoU with the current box
            iou = calculate_iou(boxes[current], boxes[idx])
            
            # Keep boxes with IoU below threshold
            if iou <= iou_threshold:
                remaining.append(idx)
        
        indices = remaining
    
    return keep

def inference(image_path, output_path='output.jpg', conf_threshold=0.1, model_type='standard'):
    global stored_detections
    
    print(f"\n=== Starting inference for {image_path} with {model_type} model ===")
    model_config = MODEL_CONFIGS[model_type]
    model_path = model_config['path']
    
    # Check if we already have detections for this image and model
    cache_key = f"{image_path}_{model_type}"
    if cache_key in stored_detections:
        print("Using stored detections")
        original_image = stored_detections[cache_key]['image']
        boxes_info = stored_detections[cache_key]['boxes']
        print(f"Applying threshold {conf_threshold} to {len(boxes_info)} stored boxes")
    else:
        print(f"Running new inference with {model_config['name']}")
        # Load the YOLOv8 model
        model = YOLO(model_path)
        model.conf = 0.1  # Keep low to get all potential detections
        model.iou = 0.45

        # Perform inference
        results = model(image_path)
        ids2labels = {0: 'defect-illisible', 1 :'defect-tache'}
        # Load and store the original image
        original_image = cv2.imread(image_path)
        boxes_info = []
        
        for result in results:
            boxes = result.boxes
            print(f"Found {len(boxes)} initial detections")
            
            if len(boxes) == 0:
                continue
            
            # Convert boxes and scores to lists
            boxes_list = [box.xyxy[0].tolist() for box in boxes]
            scores_list = [box.conf[0].item() for box in boxes]
            classes_list = [box.cls[0].item() for box in boxes]
            
            # Apply custom NMS
            keep_indices = custom_nms(
                boxes=boxes_list,
                scores=scores_list,
                classes=classes_list,
                iou_threshold=0.2
            )
            
            # Store all detections
            for idx in keep_indices:
                conf = scores_list[idx]
                x1, y1, x2, y2 = map(int, boxes_list[idx])
                cls = int(classes_list[idx])
                label = ids2labels[cls]
                
                box_info = {
                    'box': [x1, y1, x2, y2],
                    'confidence': conf,
                    'class': cls,
                    'label': label
                }
                boxes_info.append(box_info)
                
        # Store detections and image with model type
        stored_detections[cache_key] = {
            'image': original_image,
            'boxes': boxes_info
        }
    
    # Create canvas with margin for labels
    height, width = original_image.shape[:2]
    canvas = np.ones((height + 100, width, 3), dtype=np.uint8) * 255
    canvas[50:height+50, :] = original_image.copy()
    
    # Apply confidence threshold and draw boxes
    detected_objects = False
    max_conf = 0.0
    filtered_boxes = []
    
    for box_info in boxes_info:
        conf = box_info['confidence']
        max_conf = max(max_conf, conf)
        
        if conf >= conf_threshold:
            detected_objects = True
            filtered_boxes.append(box_info)
            
            x1, y1, x2, y2 = box_info['box']
            y1, y2 = y1 + 50, y2 + 50  # Adjust for canvas offset
            label = box_info['label']
            
            # Draw box
            cv2.rectangle(canvas, (x1, y1), (x2, y2), (255, 165, 0), 2)
            
            # Add text with confidence
            text = f"{label}: {conf:.2f}"
            font = cv2.FONT_HERSHEY_DUPLEX
            font_scale = 0.6
            thickness = 1
            text_size = cv2.getTextSize(text, font, font_scale, thickness)[0]
            
            padding = 10
            cv2.rectangle(canvas, 
                         (x1, y1 - text_size[1] - padding),
                         (x1 + text_size[0] + padding//2, y1),
                         (255, 165, 0), -1)
            cv2.putText(canvas, text, (x1 + padding//4, y1 - padding//2), 
                       font, font_scale, (0, 0, 0), thickness)

    if not detected_objects:
        print("No detections above threshold, adding no-defect label")
        text = "no-defect"
        font = cv2.FONT_HERSHEY_DUPLEX
        font_scale = 0.8
        thickness = 1
        text_size = cv2.getTextSize(text, font, font_scale, thickness)[0]
        
        text_x = (width - text_size[0]) // 2
        text_y = 30
        
        padding = 15
        cv2.rectangle(canvas, 
                     (text_x - padding, text_y - text_size[1] - padding),
                     (text_x + text_size[0] + padding, text_y + padding),
                     (255, 165, 0), -1)
        cv2.putText(canvas, text, (text_x, text_y), font, font_scale, (0, 0, 0), thickness)

    cv2.imwrite(output_path, canvas)
    print(f"=== Inference complete ===")
    print(f"Max confidence: {max_conf}")
    print(f"Boxes above threshold: {len(filtered_boxes)}")
    
    return max_conf, filtered_boxes

if __name__ == "__main__":
    # Test the inference function
    test_image_path = "test.jpg"
    success, boxes_info = inference(test_image_path)
    print(f"Inference {'successful' if success else 'failed'}") 