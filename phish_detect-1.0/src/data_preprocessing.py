import pandas as pd
from sklearn.model_selection import train_test_split

def load_data():
    data = pd.read_csv('data/phishIIL.csv')

    data = data[['url', 'label']]
    features = data.drop(columns=['FILENAME', 'URL', 'label'])
    target = data['label'].apply(lambda x: 1 if x == 'phishing' else 0)

    data['label'] = data['label'].apply(lambda x: 1 if x == 'phishing' else 0)

    return features, target

def split_data(features, target):
    return train_test_split(features, target, test_size=0.2, random_state=42)
