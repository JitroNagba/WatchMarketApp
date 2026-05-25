import React, { useState, useEffect, useRef } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  ScrollView,
  TouchableOpacity,
  Image,
  Dimensions,
  Modal,
  ActivityIndicator,
} from "react-native";
import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
} from "firebase/auth";
import {
  getFirestore,
  collection,
  addDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  where,
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCtK7FWIRyziaXeeeEXiZZ_2hbTtvHcoQo",
  authDomain: "watchmarketapp-19930.firebaseapp.com",
  projectId: "watchmarketapp-19930",
  storageBucket: "watchmarketapp-19930.firebasestorage.app",
  messagingSenderId: "384222118861",
  appId: "1:384222118861:web:04da5ab9ff73619cf53a84",
  measurementId: "G-WDHRT9H9J2",
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
const auth = getAuth(app);
const db = getFirestore(app);

const { width } = Dimensions.get("window");
const isWeb = width > 768;

interface WatchItem {
  id: string;
  name: string;
  brand: string;
  price: number;
  image: string;
  type: string;
}

interface CartItem {
  watch: WatchItem;
  quantity: number;
}

interface TransactionReceipt {
  id: string;
  userId: string;
  userEmail: string;
  items: CartItem[];
  subtotal: number;
  vat: number;
  total: number;
  paymentMethod: string;
  status: "PENDING" | "VERIFIED" | "COMPLETED" | "CANCELLED";
  date: string;
}

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [regName, setRegName] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);
  const [authError, setAuthError] = useState("");
  const [loading, setLoading] = useState(true);

  const [watches, setWatches] = useState<WatchItem[]>([]);
  const [receipts, setReceipts] = useState<TransactionReceipt[]>([]);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("ALL");

  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("GCASH");

  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [customBrand, setCustomBrand] = useState("");
  const [customName, setCustomName] = useState("");
  const [customPrice, setCustomPrice] = useState("");
  const [customType, setCustomType] = useState("AUTOMATIC");
  const [customImage, setCustomImage] = useState("");

  const fileInputRef = useRef<any>(null);
  const formatPeso = (amount: number) => "₱" + amount.toLocaleString("en-PH");

  useEffect(() => {
    let unsubscribeWatches: () => void = () => {};
    let unsubscribeTxns: () => void = () => {};

    const unsubscribeAuth = onAuthStateChanged(auth, (authenticatedUser) => {
      setUser(authenticatedUser);
      setLoading(false);

      if (authenticatedUser) {
        unsubscribeWatches = onSnapshot(
          collection(db, "products"),
          (snapshot) => {
            const itemsList: WatchItem[] = [];
            snapshot.forEach((doc) => {
              itemsList.push({ id: doc.id, ...doc.data() } as WatchItem);
            });
            setWatches(itemsList);
          },
          (error) => {
            console.warn(
              "Products structural stream exception:",
              error.message,
            );
          },
        );

        unsubscribeTxns = onSnapshot(
          query(
            collection(db, "transactions"),
            where("userId", "==", authenticatedUser.uid),
            orderBy("date", "desc"),
          ),
          (snapshot) => {
            const txnsList: TransactionReceipt[] = [];
            snapshot.forEach((doc) => {
              txnsList.push({
                id: doc.id,
                ...doc.data(),
              } as TransactionReceipt);
            });
            setReceipts(txnsList);
          },
          (error) => {
            console.warn(
              "Ledger tracking safely intercepting payload:",
              error.message,
            );
          },
        );
      } else {
        setWatches([]);
        setReceipts([]);
        unsubscribeWatches();
        unsubscribeTxns();
      }
    });

    return () => {
      unsubscribeAuth();
      unsubscribeWatches();
      unsubscribeTxns();
    };
  }, []);

  const handleWebFileSelection = (event: any) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCustomImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleTriggerFilePicker = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    } else {
      const sampleUri = prompt(
        "Enter explicit product photo Web URL directly here:",
      );
      if (sampleUri) setCustomImage(sampleUri);
    }
  };

  const validateEmail = (email: string) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  };

  const handleAuthAction = async () => {
    setAuthError("");
    if (isRegistering && !regName.trim()) {
      setAuthError("Please fill out all credential fields.");
      return;
    }
    if (!authEmail.trim() || !authPassword.trim()) {
      setAuthError("Please fill out all credential fields.");
      return;
    }
    if (!validateEmail(authEmail.trim())) {
      setAuthError("Please enter a valid email address.");
      return;
    }
    if (authPassword.length < 6) {
      setAuthError("Password must be at least 6 characters long.");
      return;
    }
    if (isRegistering && authPassword !== regConfirmPassword) {
      setAuthError("Passwords do not match.");
      return;
    }

    try {
      if (isRegistering) {
        await createUserWithEmailAndPassword(
          auth,
          authEmail.trim(),
          authPassword,
        );
        setRegName("");
        setRegConfirmPassword("");
      } else {
        await signInWithEmailAndPassword(auth, authEmail.trim(), authPassword);
      }
    } catch (err: any) {
      setAuthError(err.message.replace("Firebase: ", ""));
    }
  };

  const handleLogout = async () => {
    const auth = getAuth();
    try {
      await signOut(auth);
      console.log("Logged out successfully");
    } catch (error) {
      console.error("Error signing out: ", error);
    }
  };

  <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
    <Text style={styles.logoutText}>LOGOUT</Text>
  </TouchableOpacity>;

  const addToCart = (watch: WatchItem) => {
    const existing = cart.find((item) => item.watch.id === watch.id);
    if (existing) {
      setCart(
        cart.map((item) =>
          item.watch.id === watch.id
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        ),
      );
    } else {
      setCart([...cart, { watch, quantity: 1 }]);
    }
    alert(`${watch.brand} successfully appended to your cart payload!`);
  };

  const acquireImmediately = (watch: WatchItem) => {
    const existing = cart.find((item) => item.watch.id === watch.id);
    if (!existing) {
      setCart([...cart, { watch, quantity: 1 }]);
    }
    setIsCartOpen(true);
  };

  const updateQuantity = (watchId: string, delta: number) => {
    setCart(
      cart
        .map((item) => {
          if (item.watch.id === watchId) {
            const newQty = item.quantity + delta;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[],
    );
  };

  const removeProductCompletely = async (watchId: string) => {
    try {
      await deleteDoc(doc(db, "products", watchId));
      setCart(cart.filter((item) => item.watch.id !== watchId));
      alert(
        "Storefront product entry successfully dropped from distribution network.",
      );
    } catch (error: any) {
      alert("Error clearing system entry: " + error.message);
    }
  };

  const clearSpecificCartItem = (watchId: string) => {
    setCart(cart.filter((item) => item.watch.id !== watchId));
  };

  const getCartSubtotal = () =>
    cart.reduce((sum, item) => sum + item.watch.price * item.quantity, 0);
  const getCartTotalItems = () =>
    cart.reduce((sum, item) => sum + item.quantity, 0);

  const executeCheckout = async () => {
    if (cart.length === 0) return;
    setIsCheckingOut(true);
    try {
      const subtotal = getCartSubtotal();
      const vat = subtotal * 0.12;
      const total = subtotal + vat;

      await addDoc(collection(db, "transactions"), {
        userId: user.uid,
        userEmail: user.email,
        items: cart,
        subtotal,
        vat,
        total,
        paymentMethod,
        status: "PENDING",
        date: new Date().toISOString(),
      });

      setCart([]);
      setIsCheckingOut(false);
      setIsCartOpen(false);
      alert(
        "Acquisition request broadcasted securely! Check your Real-Time Invoices ledger.",
      );
    } catch (e: any) {
      alert("Checkout Allocation Error: " + e.message);
      setIsCheckingOut(false);
    }
  };

  const handleAddMockProduct = async (brandName: string) => {
    let mockData = {
      brand: brandName,
      name: "Submariner Date",
      price: 850000,
      type: "DIVER",
      image:
        "https://images.unsplash.com/photo-1547996160-81dfa63595aa?auto=format&fit=crop&q=80&w=600",
    };

    if (brandName === "Patek Philippe") {
      mockData = {
        brand: "Patek Philippe",
        name: "Nautilus Chronograph",
        price: 7200000,
        type: "CHRONOGRAPH",
        image:
          "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&q=80&w=600",
      };
    } else if (brandName === "Audemars Piguet") {
      mockData = {
        brand: "Audemars Piguet",
        name: "Royal Oak Tourbillon",
        price: 5400000,
        type: "TOURBILLON",
        image:
          "https://images.unsplash.com/photo-1622434641406-a158123450f9?auto=format&fit=crop&q=80&w=600",
      };
    }

    try {
      await addDoc(collection(db, "products"), mockData);
      alert(`${mockData.brand} successfully added to storefront array!`);
    } catch (error: any) {
      alert("Error injecting placeholder: " + error.message);
    }
  };

  const handleManualProductSubmit = async () => {
    if (!customBrand.trim() || !customName.trim() || !customPrice.trim()) {
      alert(
        "Please configure mandatory parameters (Brand, Name, and Price Value).",
      );
      return;
    }

    const priceNum = parseFloat(customPrice.replace(/[^0-9.]/g, ""));
    if (isNaN(priceNum)) {
      alert("Please input a valid real number for price modeling.");
      return;
    }

    const defaultImages: Record<string, string> = {
      AUTOMATIC:
        "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&q=80&w=600",
      TOURBILLON:
        "https://images.unsplash.com/photo-1622434641406-a158123450f9?auto=format&fit=crop&q=80&w=600",
      CHRONOGRAPH:
        "https://images.unsplash.com/photo-1547996160-81dfa63595aa?auto=format&fit=crop&q=80&w=600",
      DIVER:
        "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&q=80&w=600",
    };

    const finalProduct = {
      brand: customBrand.trim(),
      name: customName.trim(),
      price: priceNum,
      type: customType,
      image:
        customImage.trim() ||
        defaultImages[customType] ||
        defaultImages.AUTOMATIC,
    };

    try {
      await addDoc(collection(db, "products"), finalProduct);
      alert(
        `Asset entry for ${finalProduct.brand} uploaded successfully with full display parameters!`,
      );
      setCustomBrand("");
      setCustomName("");
      setCustomPrice("");
      setCustomImage("");
      setIsManualModalOpen(false);
    } catch (err: any) {
      alert("Firestore provisioning allocation exception: " + err.message);
    }
  };

  const filteredWatches = watches.filter((watch) => {
    const watchType = watch.type ? watch.type.toUpperCase() : "";
    const matchesFilter = activeFilter === "ALL" || watchType === activeFilter;
    const matchesSearch =
      watch.name?.toLowerCase().includes(search.toLowerCase()) ||
      watch.brand?.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  if (loading) {
    return (
      <View
        style={[
          styles.container,
          { justifyContent: "center", alignItems: "center" },
        ]}
      >
        <ActivityIndicator size="large" color="#00FFCC" />
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.authContainer}>
        <View style={styles.authCard}>
          <Text style={styles.authTitle}>
            {isRegistering ? "WatchMarket Registration" : "WatchMarket Login"}
          </Text>
          <Text style={styles.authSubtitle}>
            Please authentic your identity instance matrix before opening
            operational dashboards.
          </Text>

          {authError ? <Text style={styles.errorText}>{authError}</Text> : null}

          {isRegistering && (
            <TextInput
              style={styles.authInput}
              placeholder="Your Name"
              placeholderTextColor="#556075"
              value={regName}
              onChangeText={setRegName}
            />
          )}

          <TextInput
            style={styles.authInput}
            placeholder="Email Address"
            placeholderTextColor="#556075"
            value={authEmail}
            onChangeText={setAuthEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />

          <TextInput
            style={styles.authInput}
            placeholder="Password"
            placeholderTextColor="#556075"
            value={authPassword}
            onChangeText={setAuthPassword}
            secureTextEntry
            autoCapitalize="none"
          />

          {isRegistering && (
            <TextInput
              style={styles.authInput}
              placeholder="Confirm Password"
              placeholderTextColor="#556075"
              value={regConfirmPassword}
              onChangeText={setRegConfirmPassword}
              secureTextEntry
              autoCapitalize="none"
            />
          )}

          <TouchableOpacity
            style={styles.primaryAuthButton}
            onPress={handleAuthAction}
          >
            <Text style={styles.primaryAuthButtonText}>
              {isRegistering ? "REGISTER SYSTEM ACCOUNT" : "LOGIN"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              setIsRegistering(!isRegistering);
              setAuthError("");
            }}
          >
            <Text style={styles.switchAuthModeText}>
              {isRegistering
                ? "Already Have An Account? Log in here"
                : "Don't Have An Account? Register Here"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#07080B" }}>
      {/* Hidden browser file input bridge for parsing local image arrays */}
      {React.createElement("input", {
        type: "file",
        ref: fileInputRef,
        onChange: handleWebFileSelection,
        accept: "image/*",
        style: { display: "none" },
      })}

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
      >
        <View style={styles.premiumHeader}>
          <Text style={styles.headerLogo}>🔲 WatchMarket</Text>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.logoutButton}
              onPress={handleLogout}
            >
              <Text style={styles.logoutText}>LOGOUT</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cartTriggerButton}
              onPress={() => setIsCartOpen(true)}
            >
              <Text style={styles.cartTriggerText}>
                🛒 CART ({getCartTotalItems()})
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.heroSection}>
          <Text style={styles.storeTitle}>PRESTIGE TIMEPIECES</Text>
          <Text style={styles.storeSubtitle}>
            REAL-TIME PERSISTENT DATA INTERFACE
          </Text>
        </View>

        <View style={styles.injectionContainer}>
          <Text style={styles.injectionHeading}>
            ➕ PROVISION REAL-TIME STOCK ASSETS
          </Text>
          <View style={styles.injectionRow}>
            <TouchableOpacity
              style={[styles.injectionBtn, { borderColor: "#FFD700" }]}
              onPress={() => handleAddMockProduct("Rolex")}
            >
              <Text style={styles.injectionBtnText}>+ ROLEX</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.injectionBtn, { borderColor: "#A370DB" }]}
              onPress={() => handleAddMockProduct("Patek Philippe")}
            >
              <Text style={styles.injectionBtnText}>+ PATEK PHILIPPE</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.injectionBtn, { borderColor: "#00FFCC" }]}
              onPress={() => handleAddMockProduct("Audemars Piguet")}
            >
              <Text style={styles.injectionBtnText}>+ AUDEMARS P.</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.manualFormTriggerBtn}
            onPress={() => setIsManualModalOpen(true)}
          >
            <Text style={styles.manualFormTriggerBtnText}>
              ➕ ADD MORE PRODUCT
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.searchWrapper}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search catalog arrays..."
            placeholderTextColor="#667085"
            value={search}
            onChangeText={setSearch}
          />
        </View>

        <View style={styles.filterRow}>
          {["ALL", "AUTOMATIC", "TOURBILLON", "CHRONOGRAPH", "DIVER"].map(
            (filter) => (
              <TouchableOpacity
                key={filter}
                onPress={() => setActiveFilter(filter)}
                style={[
                  styles.filterChip,
                  activeFilter === filter && styles.activeFilterChip,
                ]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    activeFilter === filter && styles.activeFilterChipText,
                  ]}
                >
                  {filter}
                </Text>
              </TouchableOpacity>
            ),
          )}
        </View>

        <Text style={styles.sectionHeading}>🔥 STOREFRONT ASSETS</Text>
        <View style={styles.gridContainer}>
          {filteredWatches.map((watch) => (
            <View key={watch.id} style={styles.productCard}>
              <View style={styles.imageWrapper}>
                <Image
                  source={{ uri: watch.image }}
                  style={styles.productImage}
                  resizeMode="cover"
                />
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {watch.type ? watch.type.toUpperCase() : "GENERAL"}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.deleteCardBadge}
                  onPress={() => removeProductCompletely(watch.id)}
                >
                  <Text style={styles.deleteCardBadgeText}>
                    🗑️ REMOVE PRODUCT
                  </Text>
                </TouchableOpacity>
              </View>
              <View style={styles.cardInfo}>
                <Text style={styles.brandText}>{watch.brand}</Text>
                <Text style={styles.watchName}>{watch.name}</Text>
                <Text
                  style={{
                    marginBottom: 15,
                    color: "#FFFFFF",
                    fontSize: 18,
                    fontWeight: "700",
                  }}
                >
                  {formatPeso(watch.price)}
                </Text>

                <View style={styles.dualActionButtonRow}>
                  <TouchableOpacity
                    style={styles.actionCartBtn}
                    onPress={() => addToCart(watch)}
                  >
                    <Text style={styles.actionCartBtnText}>ADD TO CART</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.actionAcquireBtn}
                    onPress={() => acquireImmediately(watch)}
                  >
                    <Text style={styles.actionAcquireBtnText}>ACQUIRE</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.transactionSection}>
          <Text style={styles.sectionHeading}>
            🧾 REAL-TIME LEDGER INVOICES
          </Text>
          {receipts.length > 0 ? (
            receipts.map((invoice) => (
              <View key={invoice.id} style={styles.receiptPaper}>
                <View style={styles.receiptHeader}>
                  <Text style={styles.receiptLogo}>
                    WatchMarket DIGITAL RECEIPT
                  </Text>
                  <Text style={styles.receiptMeta}>
                    OPERATOR: {invoice.userEmail}
                  </Text>
                  <Text style={styles.receiptMeta}>TXN CODE: {invoice.id}</Text>
                </View>
                <View style={styles.receiptDivider} />
                {invoice.items &&
                  invoice.items.map((item, idx) => (
                    <View key={idx} style={styles.receiptLineItem}>
                      <Text style={styles.receiptItemName}>
                        {item.watch?.brand} {item.watch?.name} (x{item.quantity}
                        )
                      </Text>
                      <Text style={styles.receiptItemPrice}>
                        {formatPeso((item.watch?.price || 0) * item.quantity)}
                      </Text>
                    </View>
                  ))}
                <View style={styles.receiptDivider} />
                <View style={styles.receiptSummaryRow}>
                  <Text style={styles.receiptSummaryLabel}>SUBTOTAL</Text>
                  <Text style={styles.receiptSummaryValue}>
                    {formatPeso(invoice.subtotal)}
                  </Text>
                </View>
                <View style={styles.receiptSummaryRow}>
                  <Text style={styles.receiptSummaryLabel}>PH VAT (12%)</Text>
                  <Text style={styles.receiptSummaryValue}>
                    {formatPeso(invoice.vat)}
                  </Text>
                </View>
                <View style={styles.receiptSummaryRow}>
                  <Text style={styles.receiptTotalLabel}>
                    TOTAL ACQUIRED VALUE
                  </Text>
                  <Text style={styles.receiptTotalValue}>
                    {formatPeso(invoice.total)}
                  </Text>
                </View>

                <View style={styles.receiptFooter}>
                  <Text
                    style={[
                      styles.settledBadge,
                      {
                        backgroundColor:
                          invoice.status === "COMPLETED"
                            ? "#ECFDF3"
                            : "#FFFAEB",
                        color:
                          invoice.status === "COMPLETED"
                            ? "#027A48"
                            : "#B54708",
                        overflow: "hidden",
                      },
                    ]}
                  >
                    STATUS: {invoice.status} VIA {invoice.paymentMethod}
                  </Text>
                </View>
              </View>
            ))
          ) : (
            <View style={styles.emptyLogBox}>
              <Text style={styles.emptyLogText}>
                No operations recorded across network.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* FULLY FUNCTIONAL DYNAMIC VISUAL CART MODAL */}
      <Modal visible={isCartOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.cartContainer}>
            <View style={styles.cartHeader}>
              <Text style={styles.cartTitle}>
                🛒 SECURE CHECKOUT CART ({getCartTotalItems()})
              </Text>
              <TouchableOpacity onPress={() => setIsCartOpen(false)}>
                <Text style={styles.closeCartX}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={{ flex: 1, padding: 20 }}>
              {cart.length === 0 ? (
                <View
                  style={{
                    alignItems: "center",
                    marginTop: 60,
                    paddingHorizontal: 20,
                  }}
                >
                  <Text
                    style={{
                      color: "#8E9AA8",
                      textAlign: "center",
                      fontSize: 15,
                      lineHeight: 22,
                    }}
                  >
                    Your visual inventory allocation buffer is empty. Go ahead
                    and add some timepieces from the main marketplace.
                  </Text>
                </View>
              ) : (
                cart.map((item) => (
                  <View key={item.watch.id} style={styles.cartItemRow}>
                    {/* Real image preview within cart view context */}
                    <Image
                      source={{ uri: item.watch.image }}
                      style={styles.cartMiniThumbnail}
                      resizeMode="cover"
                    />

                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={styles.cartItemName} numberOfLines={1}>
                        {item.watch.brand} {item.watch.name}
                      </Text>
                      <Text style={styles.cartItemPrice}>
                        {formatPeso(item.watch.price)}
                      </Text>
                    </View>

                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 12,
                      }}
                    >
                      <View style={styles.qtyControls}>
                        <TouchableOpacity
                          style={styles.qtyBtn}
                          onPress={() => updateQuantity(item.watch.id, -1)}
                        >
                          <Text style={styles.qtyBtnText}>-</Text>
                        </TouchableOpacity>
                        <Text style={styles.qtyText}>{item.quantity}</Text>
                        <TouchableOpacity
                          style={styles.qtyBtn}
                          onPress={() => updateQuantity(item.watch.id, 1)}
                        >
                          <Text style={styles.qtyBtnText}>+</Text>
                        </TouchableOpacity>
                      </View>

                      <TouchableOpacity
                        style={styles.cartTrashBtn}
                        onPress={() => clearSpecificCartItem(item.watch.id)}
                      >
                        <Text
                          style={{
                            color: "#FF4D4D",
                            fontSize: 11,
                            fontWeight: "800",
                          }}
                        >
                          REMOVE
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>

            <View style={styles.checkoutBox}>
              <Text style={styles.payMethodLabel}>
                ACQUISITION ROUTING METHOD
              </Text>
              <View style={styles.paymentSelectorRow}>
                {["GCASH", "MAYA", "CREDIT CARD"].map((method) => (
                  <TouchableOpacity
                    key={method}
                    onPress={() => setPaymentMethod(method)}
                    style={[
                      styles.payOption,
                      paymentMethod === method && styles.activePayOption,
                    ]}
                  >
                    <Text
                      style={[
                        styles.payOptionText,
                        paymentMethod === method && styles.activePayOptionText,
                      ]}
                    >
                      {method}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.cartTotalRow}>
                <Text style={styles.cartTotalLabel}>ESTIMATED SUB-DEBIT: </Text>
                <Text style={styles.cartTotalVal}>
                  {formatPeso(getCartSubtotal())}
                </Text>
              </View>
              <TouchableOpacity
                style={[
                  styles.finalizeButton,
                  cart.length === 0 && { opacity: 0.4 },
                ]}
                onPress={executeCheckout}
                disabled={isCheckingOut || cart.length === 0}
              >
                <Text style={styles.finalizeButtonText}>
                  {isCheckingOut
                    ? "PROCESSING ENCRYPTED ROUTING..."
                    : "PROCEED TO PAY & CHECKOUT"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* CUSTOM SCHEMA INJECTION MODAL WITH REAL TIME LOCAL IMAGE INJECTOR */}
      <Modal visible={isManualModalOpen} animationType="fade" transparent>
        <View style={styles.modalOverlayCenter}>
          <View style={styles.manualFormCard}>
            <View style={styles.manualFormHeader}>
              <Text style={styles.manualFormTitle}>
                PROVISION CUSTOM PRODUCT
              </Text>
              <TouchableOpacity onPress={() => setIsManualModalOpen(false)}>
                <Text style={styles.closeCartX}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ padding: 20 }}>
              <Text style={styles.inputLabel}>BRAND NAME</Text>
              <TextInput
                style={styles.authInput}
                placeholder="e.g., Rolex, Omega, Tag Heuer"
                placeholderTextColor="#556075"
                value={customBrand}
                onChangeText={setCustomBrand}
              />

              <Text style={styles.inputLabel}>PRODUCT MODEL NAME</Text>
              <TextInput
                style={styles.authInput}
                placeholder="e.g., Speedmaster Automatic"
                placeholderTextColor="#556075"
                value={customName}
                onChangeText={setCustomName}
              />

              <Text style={styles.inputLabel}>PRICE (PHP)</Text>
              <TextInput
                style={styles.authInput}
                placeholder="e.g., 380000"
                placeholderTextColor="#556075"
                keyboardType="numeric"
                value={customPrice}
                onChangeText={(customPriceInput) =>
                  setCustomPrice(customPriceInput)
                }
              />

              <Text style={styles.inputLabel}>ADD IMAGE</Text>
              {customImage ? (
                <View style={styles.localPreviewWrapper}>
                  <Image
                    source={{ uri: customImage }}
                    style={styles.localImageThumbnail}
                  />
                  <TouchableOpacity
                    style={styles.clearImageSelectionBtn}
                    onPress={() => setCustomImage("")}
                  >
                    <Text
                      style={{
                        color: "#FFFFFF",
                        fontSize: 11,
                        fontWeight: "700",
                      }}
                    >
                      RESET PHOTO
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.filePickerTriggerBtn}
                  onPress={handleTriggerFilePicker}
                >
                  <Text style={styles.filePickerTriggerBtnText}>
                    📁 SELECT IMAGE FROM LOCAL DISK / FILE
                  </Text>
                </TouchableOpacity>
              )}

              <Text style={[styles.inputLabel, { marginTop: 15 }]}>
                ENGINE / INTERFACE TYPE
              </Text>
              <View style={[styles.paymentSelectorRow, { marginTop: 5 }]}>
                {["AUTOMATIC", "CHRONOGRAPH", "TOURBILLON", "DIVER"].map(
                  (typeOption) => (
                    <TouchableOpacity
                      key={typeOption}
                      style={[
                        styles.payOption,
                        customType === typeOption && styles.activePayOption,
                      ]}
                      onPress={() => setCustomType(typeOption)}
                    >
                      <Text
                        style={[
                          styles.payOptionText,
                          { fontSize: 9 },
                          customType === typeOption &&
                            styles.activePayOptionText,
                        ]}
                      >
                        {typeOption}
                      </Text>
                    </TouchableOpacity>
                  ),
                )}
              </View>

              <TouchableOpacity
                style={styles.submitProductBtn}
                onPress={handleManualProductSubmit}
              >
                <Text style={styles.submitProductBtnText}>ADD PRODUCT</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#07080B" },
  contentContainer: { paddingBottom: 60 },
  authContainer: {
    flex: 1,
    backgroundColor: "#06070d",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  authCard: {
    width: "100%",
    maxWidth: 430,
    backgroundColor: "#0f111a",
    borderRadius: 12,
    padding: 35,
    borderWidth: 1,
    borderColor: "#171b26",
  },
  authTitle: {
    color: "#00ffcc",
    fontSize: 24,
    fontWeight: "900",
    textAlign: "center",
    letterSpacing: 0.5,
  },
  authSubtitle: {
    color: "#525f73",
    fontSize: 12,
    textAlign: "center",
    marginTop: 8,
    marginBottom: 25,
    lineHeight: 18,
  },
  authInput: {
    backgroundColor: "#06070c",
    height: 52,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#161924",
    paddingHorizontal: 16,
    color: "#FFFFFF",
    marginBottom: 15,
    fontSize: 14,
  },
  primaryAuthButton: {
    backgroundColor: "#00ffcc",
    height: 52,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 10,
    marginBottom: 20,
  },
  primaryAuthButtonText: {
    color: "#000000",
    fontWeight: "900",
    fontSize: 15,
    letterSpacing: 0.5,
  },
  switchAuthModeText: {
    color: "#455166",
    fontSize: 12,
    textAlign: "center",
    fontWeight: "500",
  },
  errorText: {
    color: "#FF3B30",
    fontSize: 12,
    textAlign: "center",
    marginBottom: 15,
    fontWeight: "600",
  },
  premiumHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#0E1118",
    paddingHorizontal: "5%",
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderColor: "#1C2230",
    gap: 15,
  },
  headerLogo: {
    color: "#00FFCC",
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 2,
  },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 15 },
  logoutButton: {
    backgroundColor: "#2A1414",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#5C1D1D",
  },
  logoutText: { color: "#FF7373", fontSize: 11, fontWeight: "700" },
  cartTriggerButton: {
    backgroundColor: "#161B26",
    borderWidth: 1,
    borderColor: "#00FFCC",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  cartTriggerText: { color: "#00FFCC", fontSize: 12, fontWeight: "700" },
  heroSection: { alignItems: "center", marginVertical: 30 },
  storeTitle: {
    fontSize: isWeb ? 40 : 26,
    color: "#FFFFFF",
    fontWeight: "900",
    letterSpacing: 6,
    textAlign: "center",
  },
  storeSubtitle: {
    fontSize: 12,
    color: "#00FFCC",
    fontWeight: "600",
    letterSpacing: 3,
    marginTop: 10,
    textAlign: "center",
  },
  injectionContainer: {
    width: "90%",
    maxWidth: 800,
    alignSelf: "center",
    backgroundColor: "#0F121D",
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#232C3F",
    marginBottom: 25,
  },
  injectionHeading: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 12,
    textAlign: "center",
  },
  injectionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
  },
  injectionBtn: {
    flex: 1,
    backgroundColor: "#161C2A",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    borderWidth: 1,
  },
  injectionBtnText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "900",
  },
  manualFormTriggerBtn: {
    backgroundColor: "rgba(0, 255, 204, 0.08)",
    borderWidth: 1,
    borderColor: "#00FFCC",
    borderStyle: "dashed",
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 15,
  },
  manualFormTriggerBtnText: {
    color: "#00FFCC",
    fontSize: 11,
    fontWeight: "800",
  },
  searchWrapper: {
    flexDirection: "row",
    maxWidth: 800,
    width: "90%",
    alignSelf: "center",
    backgroundColor: "#121620",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#232A3B",
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  searchInput: { flex: 1, color: "#FFFFFF", fontSize: 15, height: 50 },
  filterRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 10,
    flexWrap: "wrap",
    marginBottom: 40,
    paddingHorizontal: 20,
  },
  filterChip: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: "#232A3B",
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
  },
  activeFilterChip: {
    borderColor: "#00FFCC",
    backgroundColor: "rgba(0, 255, 204, 0.05)",
  },
  filterChipText: { color: "#667085", fontSize: 11, fontWeight: "700" },
  activeFilterChipText: { color: "#00FFCC" },
  sectionHeading: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: 2,
    width: "90%",
    maxWidth: 1200,
    alignSelf: "center",
    marginBottom: 20,
  },
  gridContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 25,
    width: "90%",
    maxWidth: 1200,
    alignSelf: "center",
    marginBottom: 50,
  },
  productCard: {
    width: isWeb ? 270 : "100%",
    backgroundColor: "#121620",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#1F2433",
    overflow: "hidden",
  },
  imageWrapper: { width: "100%", height: 240, backgroundColor: "#1A202C" },
  productImage: { width: "100%", height: "100%" },
  badge: {
    position: "absolute",
    top: 12,
    left: 12,
    backgroundColor: "rgba(7, 8, 11, 0.75)",
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  badgeText: { color: "#00FFCC", fontSize: 10, fontWeight: "700" },
  deleteCardBadge: {
    position: "absolute",
    top: 12,
    right: 12,
    backgroundColor: "rgba(223, 53, 53, 0.85)",
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  deleteCardBadgeText: { color: "#FFFFFF", fontSize: 10, fontWeight: "700" },
  cardInfo: { padding: 20 },
  brandText: {
    color: "#00FFCC",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 2,
  },
  watchName: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "600",
    marginTop: 4,
    marginBottom: 10,
  },
  dualActionButtonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 5,
  },
  actionCartBtn: {
    flex: 1,
    backgroundColor: "#161C2A",
    borderWidth: 1,
    borderColor: "#232C3F",
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
  },
  actionCartBtnText: {
    color: "#667085",
    fontSize: 11,
    fontWeight: "700",
  },
  actionAcquireBtn: {
    flex: 1,
    backgroundColor: "#00FFCC",
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
  },
  actionAcquireBtnText: {
    color: "#07080B",
    fontSize: 11,
    fontWeight: "900",
  },
  transactionSection: {
    width: "90%",
    maxWidth: 800,
    alignSelf: "center",
    marginTop: 20,
  },
  emptyLogBox: {
    backgroundColor: "#0F111A",
    borderRadius: 12,
    padding: 30,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#1F2433",
    borderStyle: "dashed",
  },
  emptyLogText: { color: "#667085", fontSize: 14 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.8)",
    justifyContent: "flex-end",
    alignItems: "center",
  },
  modalOverlayCenter: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.85)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  cartContainer: {
    width: isWeb ? 600 : "100%",
    height: "85%",
    backgroundColor: "#0F121D",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: "#232C3F",
  },
  manualFormCard: {
    width: "100%",
    maxWidth: 500,
    backgroundColor: "#0F121D",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#232C3F",
    maxHeight: "90%",
    overflow: "hidden",
  },
  manualFormHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 20,
    borderBottomWidth: 1,
    borderColor: "#1F283B",
  },
  manualFormTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 1,
  },
  inputLabel: {
    color: "#00FFCC",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 6,
  },
  filePickerTriggerBtn: {
    backgroundColor: "rgba(0, 255, 204, 0.05)",
    borderWidth: 1,
    borderColor: "#00FFCC",
    borderRadius: 8,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 15,
    borderStyle: "dashed",
  },
  filePickerTriggerBtnText: {
    color: "#00FFCC",
    fontSize: 12,
    fontWeight: "700",
  },
  localPreviewWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#161C2A",
    padding: 12,
    borderRadius: 10,
    gap: 15,
    marginBottom: 15,
  },
  localImageThumbnail: {
    width: 70,
    height: 70,
    borderRadius: 8,
    backgroundColor: "#000",
  },
  clearImageSelectionBtn: {
    backgroundColor: "#E04444",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  submitProductBtn: {
    backgroundColor: "#00FFCC",
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 20,
  },
  submitProductBtnText: {
    color: "#07080B",
    fontWeight: "900",
    fontSize: 13,
  },
  cartHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 24,
    borderBottomWidth: 1,
    borderColor: "#1F283B",
  },
  cartTitle: { color: "#FFFFFF", fontSize: 16, fontWeight: "900" },
  closeCartX: { color: "#667085", fontSize: 20, fontWeight: "bold" },
  cartItemRow: {
    flexDirection: "row",
    backgroundColor: "#161C2A",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    alignItems: "center",
    gap: 12,
  },
  cartMiniThumbnail: {
    width: 50,
    height: 50,
    borderRadius: 6,
    backgroundColor: "#222",
  },
  cartItemName: { color: "#FFFFFF", fontSize: 13, fontWeight: "600", flex: 1 },
  cartItemPrice: { color: "#00FFCC", fontSize: 12, marginTop: 2 },
  qtyControls: { flexDirection: "row", alignItems: "center", gap: 8 },
  qtyBtn: {
    backgroundColor: "#232C3F",
    width: 26,
    height: 26,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyBtnText: { color: "#FFFFFF", fontWeight: "bold", fontSize: 14 },
  qtyText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
    minWidth: 16,
    textAlign: "center",
  },
  cartTrashBtn: {
    backgroundColor: "rgba(255, 77, 77, 0.12)",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "rgba(255, 77, 77, 0.3)",
  },
  checkoutBox: {
    padding: 24,
    borderTopWidth: 1,
    borderColor: "#1F283B",
    backgroundColor: "#0A0D14",
  },
  payMethodLabel: {
    color: "#667085",
    fontSize: 11,
    fontWeight: "800",
    marginBottom: 10,
  },
  paymentSelectorRow: { flexDirection: "row", gap: 8, marginBottom: 20 },
  payOption: {
    flex: 1,
    backgroundColor: "#161C2A",
    padding: 10,
    borderRadius: 8,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#232C3F",
  },
  activePayOption: {
    borderColor: "#00FFCC",
    backgroundColor: "rgba(0,255,204,0.05)",
  },
  payOptionText: { color: "#667085", fontSize: 11, fontWeight: "700" },
  activePayOptionText: { color: "#00FFCC" },
  cartTotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  cartTotalLabel: { color: "#FFFFFF", fontSize: 14 },
  cartTotalVal: { color: "#00FFCC", fontSize: 18, fontWeight: "800" },
  finalizeButton: {
    backgroundColor: "#00FFCC",
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  finalizeButtonText: { color: "#07080B", fontWeight: "900" },
  receiptPaper: {
    backgroundColor: "#FFFFFF",
    borderRadius: 4,
    padding: 24,
    marginBottom: 25,
    elevation: 5,
  },
  receiptHeader: { alignItems: "center", marginBottom: 15 },
  receiptLogo: {
    color: "#07080B",
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 2,
  },
  receiptMeta: { color: "#667085", fontSize: 10, marginTop: 2 },
  receiptDivider: {
    height: 1,
    backgroundColor: "#E4E7EC",
    borderStyle: "dashed",
    borderRadius: 1,
    marginVertical: 15,
  },
  receiptLineItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginVertical: 4,
  },
  receiptItemName: { color: "#344054", fontSize: 13, fontWeight: "500" },
  receiptItemPrice: { color: "#101828", fontSize: 13, fontWeight: "600" },
  receiptSummaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginVertical: 3,
  },
  receiptSummaryLabel: { color: "#667085", fontSize: 12 },
  receiptSummaryValue: { color: "#344054", fontSize: 12, fontWeight: "500" },
  receiptTotalLabel: { color: "#07080B", fontSize: 13, fontWeight: "800" },
  receiptTotalValue: { color: "#07080B", fontSize: 16, fontWeight: "900" },
  settledBadge: {
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 12,
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
  },
  receiptFooter: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 15,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
  },
});
