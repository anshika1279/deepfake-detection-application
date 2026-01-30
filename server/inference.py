"""
Deepfake Detection Inference Script
Uses the ensemble model (MobileNetV2 + EfficientNet-B0 + Vision Transformer)
"""

import torch
import torch.nn as nn
from torchvision import models, transforms
from PIL import Image
import sys
import json
import os

# Check for GPU
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

class DeepfakeEnsemble(nn.Module):
    def __init__(self):
        super(DeepfakeEnsemble, self).__init__()

        # ---- MobileNetV2 ----
        self.mobilenet = models.mobilenet_v2(pretrained=True)
        self.mobilenet.classifier = nn.Identity()

        # ---- EfficientNet-B0 ----
        self.efficientnet = models.efficientnet_b0(pretrained=True)
        self.efficientnet.classifier = nn.Identity()

        # ---- Vision Transformer (ViT_B_16) ----
        self.vit = models.vit_b_16(weights=models.ViT_B_16_Weights.DEFAULT)
        self.vit.heads = nn.Identity()

        # ---- Combined Classifier ----
        self.dropout = nn.Dropout(0.4)
        # MobileNetV2 → 1280, EfficientNet-B0 → 1280, ViT-B_16 → 768
        self.classifier = nn.Sequential(
            nn.Linear(1280 + 1280 + 768, 256),
            nn.ReLU(),
            nn.Dropout(0.3),
            nn.Linear(256, 1),
            nn.Sigmoid()
        )

    def forward(self, x):
        x1 = self.mobilenet(x)
        x2 = self.efficientnet(x)
        x3 = self.vit(x)
        x_concat = torch.cat((x1, x2, x3), dim=1)
        return self.classifier(self.dropout(x_concat))


def load_model(checkpoint_path):
    """Load the trained ensemble model"""
    model = DeepfakeEnsemble().to(device)
    
    if os.path.exists(checkpoint_path):
        checkpoint = torch.load(checkpoint_path, map_location=device)
        model.load_state_dict(checkpoint['model_state_dict'])
        print(f"Model loaded from {checkpoint_path}", file=sys.stderr)
    else:
        print(f"Warning: Checkpoint not found at {checkpoint_path}. Using pretrained weights.", file=sys.stderr)
    
    model.eval()
    return model


def preprocess_image(image_path):
    """Preprocess image for model inference"""
    transform = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406],
                             std=[0.229, 0.224, 0.225])
    ])
    
    image = Image.open(image_path).convert('RGB')
    return transform(image).unsqueeze(0)


def detect_deepfake(model, image_path):
    """Perform deepfake detection on an image"""
    try:
        # Preprocess image
        image_tensor = preprocess_image(image_path).to(device)
        
        # Run inference
        with torch.no_grad():
            output = model(image_tensor).item()
        
        # Determine result and confidence
        confidence = output if output > 0.65 else (1 - output)
        result = "real" if output > 0.65 else "fake"
        
        return {
            "success": True,
            "result": result,
            "confidence": round(confidence, 4),
            "raw_score": round(output, 4)
        }
    
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


if __name__ == "__main__":
    # Expect command line args: image_path [checkpoint_path]
    if len(sys.argv) < 2:
        print(json.dumps({
            "success": False,
            "error": "Usage: python inference.py <image_path> [checkpoint_path]"
        }))
        sys.exit(1)
    
    image_path = sys.argv[1]
    checkpoint_path = sys.argv[2] if len(sys.argv) > 2 else "deepfake_ensemble_checkpoint.pth"
    
    # Load model
    model = load_model(checkpoint_path)
    
    # Run detection
    result = detect_deepfake(model, image_path)
    
    # Output as JSON
    print(json.dumps(result))
