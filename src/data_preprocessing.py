import pandas as pd
from sklearn.model_selection import train_test_split

def load_data():
    data = pd.read_csv('data/phishIIL.csv')
    
    features = data.drop(columns=['FILENAME'])
    
    target = features['label']
    features = features.drop(columns=['label'])
    
    urls = data['URL'] if 'URL' in data.columns else data.get('url', None)
    
    return features, target, urls

def split_data(features, target, urls=None):
    """Split data into train and test sets"""
    if urls is not None:
        return train_test_split(features, target, urls, test_size=0.2, random_state=42)
    else:
        return train_test_split(features, target, test_size=0.2, random_state=42)
