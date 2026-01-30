# Deepfake Detection Model Setup

## Overview
The backend now integrates the ensemble model (MobileNetV2 + EfficientNet-B0 + Vision Transformer) for real deepfake detection.

## Prerequisites
- Python 3.8+ with pip installed
- PyTorch and torchvision (see `requirements.txt`)

## Setup Instructions

### 1. Install Python Dependencies
```bash
cd server
pip install -r requirements.txt
```

This installs:
- `torch` - PyTorch framework
- `torchvision` - Pre-trained models
- `Pillow` - Image processing
- `numpy` - Numerical operations

### 2. Prepare the Model Checkpoint
The model expects a checkpoint file at: `server/deepfake_ensemble_checkpoint.pth`

**Option A: Train the model (from the notebook)**
- Run the Jupyter notebook `Deepfake_detection_improved_model.ipynb`
- It will auto-save checkpoints to `deepfake_ensemble_checkpoint.pth`
- Copy/move to `server/` directory

**Option B: Convert an existing model**
- If you have a trained model, convert it to the expected format
- Save as `server/deepfake_ensemble_checkpoint.pth`

### 3. Test the Inference Script
```bash
cd server
python inference.py <path/to/test/image.jpg> [path/to/checkpoint.pth]
```

Expected output (JSON):
```json
{
  "success": true,
  "result": "deepfake",
  "confidence": 0.87,
  "raw_score": 0.87
}
```

### 4. Run the App
```bash
# From project root
npm run dev
```

The server will:
- Accept image uploads at `/api/analysis/detect`
- Call `inference.py` for each image
- Store results in the user's analysis history
- Return confidence scores and predictions

## How It Works

1. **Frontend**: User uploads image via `/detect` page
2. **Backend**: 
   - Receives image via multer
   - Calls `inference.py` with the image path
   - Spawns Python subprocess with the model
3. **Python Script**:
   - Loads the ensemble model
   - Preprocesses the image (resize to 224x224, normalize)
   - Runs inference through all 3 models (MobileNetV2, EfficientNet, ViT)
   - Combines predictions via classifier
   - Returns JSON result
4. **Backend**: 
   - Parses Python output
   - Saves result to user history
   - Returns to frontend

## Model Architecture

**Ensemble of 3 Models:**
- **MobileNetV2** (1280-dim features) - Fast, lightweight
- **EfficientNet-B0** (1280-dim features) - Efficient scaling
- **Vision Transformer (ViT-B_16)** (768-dim features) - Attention-based

**Combined Classifier:**
- Concatenates all features (3328 dims)
- 2 fully connected layers with dropout
- Sigmoid output for binary classification (0-1 confidence)

**Performance:**
- Accuracy: 99.12%
- F1 Score: 99.16%
- AUC: High precision on test set

## Troubleshooting

**"Python not found"**
- Ensure Python is in your system PATH
- Try using full path: `C:\Python311\python.exe` on Windows

**"Module not found"**
- Run `pip install -r requirements.txt` again
- Check Python version compatibility

**"Checkpoint not found"**
- The script will use pretrained ImageNet weights as fallback
- For best results, train and save the checkpoint

**Slow inference**
- First run downloads pretrained weights (~100MB)
- Subsequent runs are faster (weights cached)
- GPU support: Script auto-detects CUDA and uses GPU if available

## Future Improvements
- [ ] Batch image processing for faster throughput
- [ ] Model quantization (smaller file size, faster inference)
- [ ] Fine-tune on custom datasets
- [ ] Real-time video frame detection
- [ ] Confidence threshold customization
