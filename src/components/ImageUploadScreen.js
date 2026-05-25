import * as ImagePicker from "expo-image-picker";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { useState } from "react";
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { db } from "./firebaseConfig";

export default function ImageUploadScreen() {
  const [watchName, setWatchName] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(false);

  const pickImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 1,
    });

    if (!result.canceled) {
      setImage(result.assets[0].uri);
    }
  };

  const handlePostWatch = async () => {
    if (!watchName || !price || !description) {
      alert("Please fill in all fields.");
      return;
    }

    setLoading(true);
    try {
      await addDoc(collection(db, "watches"), {
        name: watchName,
        price: parseFloat(price) || 0,
        description: description,
        imageUrl: image || "https://images.unsplash.com/photo-1523275335684-37898b6baf30",
        createdAt: serverTimestamp(),
      });

      alert("Success! Item listed in the catalog.");
      setWatchName(""); setPrice(""); setDescription(""); setImage(null);
    } catch (error) {
      alert("Error: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.center}>
      <View style={styles.card}>
        <Text style={styles.title}>LIST NEW TIMEPIECE</Text>
        
        <TextInput style={styles.input} placeholder="Model Name" placeholderTextColor="#999" value={watchName} onChangeText={setWatchName} />
        <TextInput style={styles.input} placeholder="Price (PHP)" placeholderTextColor="#999" keyboardType="numeric" value={price} onChangeText={setPrice} />
        <TextInput style={[styles.input, styles.textArea]} placeholder="Product Description" placeholderTextColor="#999" multiline value={description} onChangeText={setDescription} />

        <TouchableOpacity style={styles.imageButton} onPress={pickImage}>
          <Text style={styles.buttonText}>{image ? "Image Selected" : "Select Product Image"}</Text>
        </TouchableOpacity>

        {image && <Image source={{ uri: image }} style={styles.preview} />}

        <TouchableOpacity style={styles.submitButton} onPress={handlePostWatch} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitButtonText}>PUBLISH TO MARKET</Text>}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#d1d8e0" },
  center: { alignItems: "center", paddingVertical: 30 },
  card: { 
    backgroundColor: "#ffffff", 
    padding: 25, 
    borderRadius: 20, 
    width: "90%", 
    maxWidth: 500, 
    shadowColor: "#000", 
    shadowOffset: { width: 0, height: 10 }, 
    shadowOpacity: 0.1, 
    shadowRadius: 10, 
    elevation: 5 
  },
  title: { fontSize: 20, fontWeight: "200", letterSpacing: 2, color: "#2c3e50", marginBottom: 25, textAlign: "center" },
  input: { borderBottomWidth: 1, borderBottomColor: "#bdc3c7", paddingVertical: 10, marginBottom: 20, fontSize: 16, color: "#333" },
  textArea: { height: 60 },
  imageButton: { backgroundColor: "#f0f2f5", padding: 15, borderRadius: 10, alignItems: "center", marginBottom: 20 },
  buttonText: { color: "#2c3e50", fontWeight: "600" },
  preview: { width: "100%", height: 200, borderRadius: 10, marginBottom: 20 },
  submitButton: { backgroundColor: "#2c3e50", padding: 18, borderRadius: 10, alignItems: "center" },
  submitButtonText: { color: "#fff", fontWeight: "bold", letterSpacing: 1 }
});