import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  Dimensions,
  FlatList,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { auth, db } from "./firebaseConfig";

const { width } = Dimensions.get("window");
const numColumns = 2;
const itemSize = (width * 0.9) / numColumns - 20;

export default function WatchMarketScreen() {
  const [watches, setWatches] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [searchQuery, setSearchQuery] = useState(""); // State para sa search
  const currentUser = auth.currentUser;

  useEffect(() => {
    const qWatches = query(
      collection(db, "watches"),
      orderBy("createdAt", "desc"),
    );
    const unsubscribeWatches = onSnapshot(qWatches, (snapshot) => {
      const watchList = [];
      snapshot.forEach((doc) => {
        watchList.push({ id: doc.id, ...doc.data() });
      });
      setWatches(watchList);
    });

    let unsubscribePurchases = () => {};
    if (currentUser) {
      const qPurchases = query(
        collection(db, "purchases"),
        where("buyerEmail", "==", currentUser.email),
        orderBy("purchasedAt", "desc"),
      );
      unsubscribePurchases = onSnapshot(qPurchases, (snapshot) => {
        const purchaseList = [];
        snapshot.forEach((doc) => {
          purchaseList.push({ id: doc.id, ...doc.data() });
        });
        setPurchases(purchaseList);
      });
    }
    return () => {
      unsubscribeWatches();
      unsubscribePurchases();
    };
  }, [currentUser]);

  // Logic para sa filtering
  const filteredWatches = watches.filter((watch) =>
    watch.name.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const handlePurchase = async (item) => {
    try {
      await addDoc(collection(db, "purchases"), {
        watchId: item.id,
        name: item.name,
        price: item.price,
        imageUrl: item.imageUrl,
        buyerEmail: currentUser.email,
        purchasedAt: serverTimestamp(),
      });
      alert("Purchase successful!");
    } catch (error) {
      alert("Transaction failed.");
    }
  };

  const handleCancel = async (id) => {
    try {
      await deleteDoc(doc(db, "purchases", id));
      alert("Order cancelled.");
    } catch (error) {
      alert("Failed to cancel.");
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteDoc(doc(db, "watches", id));
      alert("Product removed from market.");
    } catch (error) {
      alert("Delete failed.");
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.contentWrapper}>
        <Text style={styles.headerTitle}>PRESTIGE TIMEPIECES</Text>

        {/* Search Bar */}
        <TextInput
          style={styles.searchBar}
          placeholder="Search by watch model..."
          placeholderTextColor="#94a3b8"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />

        <FlatList
          data={filteredWatches} // Dito gagamitin ang filtered list
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <View style={styles.watchCard}>
              <Image
                source={{ uri: item.imageUrl }}
                style={styles.watchImage}
              />
              <Text style={styles.watchName} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={styles.watchPrice}>
                PHP {Number(item.price).toLocaleString()}
              </Text>

              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={styles.buyButton}
                  onPress={() => handlePurchase(item)}
                >
                  <Text style={styles.buyButtonText}>BUY</Text>
                </TouchableOpacity>

                {currentUser?.email === "vince28@gmail.com" && (
                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => handleDelete(item.id)}
                  >
                    <Text style={styles.buyButtonText}>X</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}
          numColumns={numColumns}
          scrollEnabled={false}
        />

        <Text style={styles.sectionTitle}>TRANSACTION LOG</Text>
        {purchases.map((item) => (
          <View key={item.id} style={styles.transactionCard}>
            <View
              style={{ flexDirection: "row", alignItems: "center", flex: 1 }}
            >
              {item.imageUrl && (
                <Image
                  source={{ uri: item.imageUrl }}
                  style={styles.transactionImage}
                />
              )}
              <Text style={styles.transactionText}>
                {item.name} - PHP {Number(item.price).toLocaleString()}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => handleCancel(item.id)}
            >
              <Text style={styles.cancelButtonText}>CANCEL</Text>
            </TouchableOpacity>
          </View>
        ))}
        <View style={{ height: 50 }} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f172a" },
  contentWrapper: {
    backgroundColor: "#f8fafc",
    borderRadius: 25,
    padding: 20,
    margin: 10,
    marginTop: 20,
    minHeight: "95%",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    elevation: 5,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "100",
    letterSpacing: 5,
    marginBottom: 20,
    textAlign: "center",
    color: "#1e293b",
  },
  searchBar: {
    backgroundColor: "#ffffff",
    padding: 15,
    borderRadius: 25,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    fontSize: 16,
    color: "#1e293b",
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    marginTop: 40,
    marginBottom: 20,
    color: "#1e293b",
    borderLeftWidth: 4,
    borderLeftColor: "#1e293b",
    paddingLeft: 10,
  },
  watchCard: {
    backgroundColor: "#ffffff",
    margin: 8,
    padding: 15,
    borderRadius: 20,
    width: itemSize,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.05,
    elevation: 3,
  },
  watchImage: { width: 120, height: 120, borderRadius: 12, marginBottom: 12 },
  watchName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1e293b",
    textAlign: "center",
  },
  watchPrice: {
    fontSize: 13,
    color: "#b45309",
    marginVertical: 8,
    fontWeight: "800",
  },
  buttonRow: { flexDirection: "row", gap: 10 },
  buyButton: {
    backgroundColor: "#1e293b",
    paddingVertical: 10,
    paddingHorizontal: 25,
    borderRadius: 25,
  },
  deleteButton: {
    backgroundColor: "#ef4444",
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 25,
  },
  buyButtonText: {
    color: "#ffffff",
    fontSize: 10,
    fontWeight: "bold",
    letterSpacing: 1.5,
  },
  transactionCard: {
    backgroundColor: "#ffffff",
    padding: 15,
    borderRadius: 15,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    elevation: 2,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  transactionImage: {
    width: 60,
    height: 60,
    borderRadius: 10,
    marginRight: 15,
  },
  transactionText: { fontSize: 14, fontWeight: "600", color: "#1e293b" },
  cancelButton: {
    backgroundColor: "#64748b",
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 20,
  },
  cancelButtonText: { color: "#fff", fontSize: 10, fontWeight: "bold" },
});
