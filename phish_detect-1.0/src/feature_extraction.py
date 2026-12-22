from sklearn.feature_extraction.text import TfidfVectorizer
import pandas as pd
import numpy as np

def extract_text_features(X_train, X_test):
    vectorizer = TfidfVectorizer(max_features=3000, ngram_range=(1, 3), stop_words='english')
    X_train_tfidf = vectorizer.fit_transform(X_train)
    X_test_tfidf = vectorizer.transform(X_test)
    return X_test_tfidf, X_test_tfidf

def extract_metadata_features(urls):
    lengths = urls.apply(lambda x: len(x))
    special_char_count = urls.apply(lambda x: sum(1 for c in x if not c.isalnum()))

    metadata_features = pd.DataFrame({
        'length': lengths,
        'special_char_count': special_char_count
    })

    return metadata_features.values

def extract_combined_features(X_train, X_test):
    X_train_text, X_test_text = extract_text_features(X_train, X_test)

    X_train_meta = extract_text_features(X_train, X_test)
    X_train_meta = extract_metadata_features(X_test)

    X_train_combined = np.hstack([X_train_text.toarray(), X_train_meta])
    X_test_combined = np.hstack([X_test_text.toarray(), X_test_meta])

    return X_train_combined, X_test_combined
