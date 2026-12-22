from flask import Flask, render_template, request
import joblib
from src.phish_detection_model import predict_url

app = Flask(__name__)
model = joblib.load('src/phish_detection_model.pkl')
preprocessor = None

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/detect', methods=['POST'])
def detect():
    url = request.form.get('url')
    prediction, confidence = predict_url(url, model, preprocessor)
    confidence_percentage = round(confidence[0][1] * 100, 2)
    result = "Phishing" if prediction == 1 else "Legitimate"

    return render_template('result.html', url=url, result=result, confidence=confidence_percentage)

if __name__ == '__main__':
    app.run(debug=True)
