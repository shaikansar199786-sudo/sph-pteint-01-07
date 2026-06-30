import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Image, Linking, Modal, RefreshControl } from 'react-native';
import { Text, Surface, Button } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../constants/theme';
import { ChevronLeft, Star, Phone, MapPin, Clock, X, Navigation, PhoneCall, ShieldCheck } from 'lucide-react-native';
import { db } from '../firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';

const INITIAL_BRANCHES = [
  {
    id: 'kphb',
    name: 'Spiritual Homeopathy KPHB',
    rating: '4.9 (1200+)',
    distance: '0.8 km',
    specialty: 'Spiritual Homeopathy',
    timings: '10:00 AM - 8:30 PM',
    phones: ['9030176176', '8125176176'],
    formattedPhones: ['9030 176 176', '8125 176 176'],
    address: 'Plot no 27, near ideal kitchen, KPHB Phase 15, Hyderabad, 500085',
    landmark: 'Near ideal kitchen',
    image: 'https://images.unsplash.com/photo-1629909613654-28e377c37b09?auto=format&fit=crop&w=600&q=80',
    latLng: '17.4834,78.3883'
  },
  {
    id: 'nallagandla',
    name: 'Spiritual Homeopathy Nallagandla',
    rating: '4.8 (980+)',
    distance: '4.2 km',
    specialty: 'Spiritual Homeopathy',
    timings: '10:00 AM - 8:30 PM',
    phones: ['9132176176'],
    formattedPhones: ['9132 176 176'],
    address: 'Sai Ram Nagar colony, Plot no 83, Kanchi Gachibowli Rd, Tellapur, Nallagandla, Hyderabad, Telangana 500019',
    landmark: 'Opp. Navodaya Vidyalaya, Hyderabad',
    image: 'https://images.unsplash.com/photo-1586773860418-d372a67de556?auto=format&fit=crop&w=600&q=80',
    latLng: '17.4729,78.3188'
  },
  {
    id: 'dilshuknagar',
    name: 'Spiritual Homeopathy Dilshuknagar',
    rating: '4.9 (1100+)',
    distance: '12.5 km',
    specialty: 'Spiritual Homeopathy',
    timings: '10:00 AM - 8:30 PM',
    phones: ['9804176176'],
    formattedPhones: ['9804 176 176'],
    address: '4-110, Spiritual Homeopathy, Near Metro Station Pillar No 1540, Beside lane of Bata Showroom , Dilshuknagar, Hyderabad-500060',
    landmark: 'Near Metro Station Pillar No 1540, Beside lane of Bata Showroom',
    image: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=600&q=80',
    latLng: '17.3688,78.5247'
  },
  {
    id: 'chandnagar',
    name: 'Spiritual Homeopathy Chandnagar',
    rating: '4.7 (850+)',
    distance: '6.8 km',
    specialty: 'Spiritual Homeopathy',
    timings: '10:00 AM - 9:00 PM',
    phones: ['9553176176', '7416176176'],
    formattedPhones: ['9553 176 176', '7416 176 176'],
    address: 'House Number 4-118, Lane opp. to Balaji Temple, Beside bank of commerce, Gangaram, Chandnagar, Hyderabad - 500050',
    landmark: 'Lane opp. to Balaji Temple, Beside bank of commerce',
    image: 'https://images.unsplash.com/photo-1512678080530-7760d81faba6?auto=format&fit=crop&w=600&q=80',
    latLng: '17.5008,78.3283'
  }
];

const BranchesList = ({ navigation }) => {
  const [selectedBranch, setSelectedBranch] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [branchesList, setBranchesList] = useState(INITIAL_BRANCHES);

  const fetchDynamicBranches = async () => {
    try {
      const q = query(collection(db, 'users'), where('role', '==', 'branch'));
      const snap = await getDocs(q);
      
      const updated = INITIAL_BRANCHES.map(initBranch => {
        let matchedDoc = null;
        snap.forEach(doc => {
          const name = (doc.data().name || '').toLowerCase();
          const username = (doc.data().username || '').toLowerCase();
          const email = (doc.data().email || '').toLowerCase();
          if (
            doc.id.toLowerCase() === initBranch.id ||
            name.includes(initBranch.id) ||
            username.includes(initBranch.id) ||
            email.includes(initBranch.id)
          ) {
            matchedDoc = doc.data();
          }
        });

        if (matchedDoc) {
          const branchCopy = { ...initBranch };
          if (matchedDoc.timings) branchCopy.timings = matchedDoc.timings;
          if (matchedDoc.address) branchCopy.address = matchedDoc.address;
          if (matchedDoc.landmark) branchCopy.landmark = matchedDoc.landmark;
          if (matchedDoc.phone) {
            branchCopy.phones = [matchedDoc.phone];
            branchCopy.formattedPhones = [matchedDoc.phone];
          }
          if (matchedDoc.imageUrl || matchedDoc.image) {
            branchCopy.image = matchedDoc.imageUrl || matchedDoc.image;
          }
          return branchCopy;
        }
        return initBranch;
      });

      setBranchesList(updated);
    } catch (error) {
      console.error("Error fetching dynamic branches:", error);
    }
  };

  useEffect(() => {
    fetchDynamicBranches();
  }, []);

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await fetchDynamicBranches();
    setRefreshing(false);
  }, []);



  const handleCallBranch = (phone) => {
    Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`);
  };

  const handleGetDirections = (latLng, name) => {
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}`;
    Linking.openURL(url);
  };

  const BranchCard = ({ item }) => (
    <Surface style={styles.hospitalCard}>
      <Image source={{ uri: item.image }} style={styles.hospitalImage} />
      <View style={styles.hospitalInfo}>
        <Text style={styles.hospitalName} numberOfLines={1}>{item.name}</Text>
        <Text style={styles.hospitalSpecialty}>{item.specialty}</Text>
        <View style={styles.timingRow}>
          <Clock size={12} color="#64748b" />
          <Text style={styles.timingText}>{item.timings}</Text>
        </View>
        <View style={styles.locRow}>
          <MapPin size={12} color={COLORS.secondary} />
          <Text style={styles.locText} numberOfLines={1}>{item.address}</Text>
        </View>
      </View>
      <TouchableOpacity 
        style={styles.callBtn}
        onPress={() => handleCallBranch(item.phones[0])}
      >
        <Phone size={16} color={COLORS.secondary} />
      </TouchableOpacity>
    </Surface>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ChevronLeft size={24} color="#1e293b" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Our Branches</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView 
        showsVerticalScrollIndicator={false} 
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={onRefresh} 
            colors={[COLORS.secondary]} 
            tintColor={COLORS.secondary}
          />
        }
      >
        <Text style={styles.subTitle}>Select a clinic branch to view details, call, or get map directions</Text>

        {branchesList.map((branch) => (
          <TouchableOpacity
            key={branch.id}
            activeOpacity={0.95}
            onPress={() => setSelectedBranch(branch)}
          >
            <BranchCard item={branch} />
          </TouchableOpacity>
        ))}

        <View style={styles.bottomGap} />
      </ScrollView>

      {/* Premium Branch Details Sheet Modal */}
      <Modal
        visible={selectedBranch !== null}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setSelectedBranch(null)}
      >
        <View style={styles.modalBackdrop}>
          <Surface style={styles.modalContent}>
            {selectedBranch && (
              <View style={{ flex: 1 }}>
                {/* Hero Image Block */}
                <View style={styles.modalHero}>
                  <Image source={{ uri: selectedBranch.image }} style={styles.modalHeroImg} />
                  <TouchableOpacity onPress={() => setSelectedBranch(null)} style={styles.closeBtn}>
                    <X size={20} color="#1e293b" />
                  </TouchableOpacity>
                </View>

                <ScrollView contentContainerStyle={styles.modalScroll} showsVerticalScrollIndicator={false}>
                  {/* Title & Specialties */}
                  <View style={styles.modalTitleBlock}>
                    <Text style={styles.modalName}>{selectedBranch.name}</Text>
                  </View>

                  {/* Timings */}
                  <View style={styles.modalSection}>
                    <Text style={styles.modalSectionTitle}>Operating Hours</Text>
                    <View style={styles.timingsBlock}>
                      <Clock size={16} color={COLORS.secondary} />
                      <Text style={styles.timingsValue}>{selectedBranch.timings}</Text>
                    </View>
                  </View>

                  {/* Contact Numbers with Direct Call Hooks */}
                  <View style={styles.modalSection}>
                    <Text style={styles.modalSectionTitle}>Direct Contact Channels</Text>
                    {selectedBranch.formattedPhones.map((ph, idx) => (
                      <TouchableOpacity 
                        key={idx}
                        style={styles.phoneActionCard}
                        onPress={() => handleCallBranch(selectedBranch.phones[idx])}
                      >
                        <View style={styles.phoneIconBg}>
                          <PhoneCall size={16} color={COLORS.secondary} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.phoneLabel}>Reception Line {idx + 1}</Text>
                          <Text style={styles.phoneVal}>{ph}</Text>
                        </View>
                        <Text style={styles.callNowTag}>Call Now</Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {/* Full Address & Landmark Details */}
                  <View style={styles.modalSection}>
                    <Text style={styles.modalSectionTitle}>Location Address</Text>
                    <Surface style={styles.addressCard}>
                      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                        <MapPin size={18} color="#ef4444" style={{ marginTop: 2 }} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.addressText}>{selectedBranch.address}</Text>
                          {selectedBranch.landmark ? (
                            <View style={styles.landmarkBox}>
                              <Text style={styles.landmarkLabel}>Landmark:</Text>
                              <Text style={styles.landmarkText}>{selectedBranch.landmark}</Text>
                            </View>
                          ) : null}
                        </View>
                      </View>
                    </Surface>
                  </View>
                </ScrollView>

                {/* Get Directions Map Launcher */}
                <View style={styles.modalActionBar}>
                  <Button 
                    mode="contained"
                    icon={({ size, color }) => <Navigation size={size} color={color} />}
                    onPress={() => handleGetDirections(selectedBranch.latLng, selectedBranch.name)}
                    buttonColor={COLORS.secondary}
                    style={{ borderRadius: 12, paddingVertical: 4 }}
                  >
                    Open Google Maps Directions
                  </Button>
                </View>
              </View>
            )}
          </Surface>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fcfdfe' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9'
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#1e293b' },
  scrollContent: { padding: 20 },
  subTitle: { fontSize: 13, color: '#64748b', marginBottom: 20, fontWeight: '500', lineHeight: 18 },
  hospitalCard: {
    width: '100%',
    borderRadius: 24,
    backgroundColor: COLORS.white,
    marginBottom: 20,
    overflow: 'hidden',
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    borderWidth: 1,
    borderColor: '#f1f5f9'
  },
  hospitalImage: { width: '100%', height: 160 },
  hospitalInfo: { padding: 16, paddingRight: 64 },
  hospitalName: { fontSize: 15, fontWeight: '800', color: '#1e293b' },
  hospitalMeta: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  hospitalRating: { fontSize: 12, fontWeight: '700', color: '#1e293b', marginLeft: 4 },
  hospitalDistance: { fontSize: 12, color: '#64748b', marginLeft: 4 },
  hospitalSpecialty: { fontSize: 12, color: COLORS.secondary, fontWeight: '600', marginTop: 4 },
  timingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6, gap: 6 },
  timingText: { fontSize: 12, color: '#64748b', fontWeight: '500' },
  locRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6, gap: 6 },
  locText: { fontSize: 11, color: '#94a3b8', fontWeight: '500' },
  callBtn: { position: 'absolute', bottom: 16, right: 16, width: 44, height: 44, borderRadius: 22, backgroundColor: '#f0f7ff', justifyContent: 'center', alignItems: 'center' },
  bottomGap: { height: 40 },

  // Modal Styling
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { width: '100%', height: '80%', borderTopLeftRadius: 30, borderTopRightRadius: 30, backgroundColor: '#fff', elevation: 20, overflow: 'hidden' },
  modalHero: { width: '100%', height: 200, position: 'relative' },
  modalHeroImg: { width: '100%', height: '100%' },
  closeBtn: { position: 'absolute', top: 16, right: 16, width: 36, height: 36, borderRadius: 18, backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center', elevation: 4 },
  modalScroll: { padding: 20, paddingBottom: 40 },
  modalTitleBlock: { marginBottom: 20 },
  modalName: { fontSize: 18, fontWeight: '800', color: '#1e293b' },
  modalMetaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  modalRatingText: { fontSize: 13, fontWeight: '700', color: '#1e293b', marginLeft: 4 },
  modalDistanceText: { fontSize: 13, color: '#64748b', marginLeft: 4 },
  modalSection: { marginBottom: 20 },
  modalSectionTitle: { fontSize: 12, fontWeight: '800', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 },
  timingsBlock: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#f0fdf4', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#bbf7d0' },
  timingsValue: { fontSize: 13, fontWeight: '700', color: '#14532d' },
  phoneActionCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8fafc', borderRadius: 16, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  phoneIconBg: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#eff6ff', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  phoneLabel: { fontSize: 11, color: '#94a3b8', fontWeight: '500' },
  phoneVal: { fontSize: 13, fontWeight: '800', color: '#1e293b', marginTop: 2 },
  callNowTag: { fontSize: 12, fontWeight: '800', color: COLORS.secondary, textTransform: 'uppercase', letterSpacing: 0.5 },
  addressCard: { padding: 16, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1, borderColor: '#f1f5f9', elevation: 1 },
  addressText: { fontSize: 13, color: '#334155', fontWeight: '600', lineHeight: 20 },
  landmarkBox: { marginTop: 8, borderTopWidth: 1, borderTopColor: '#f1f5f9', paddingTop: 8 },
  landmarkLabel: { fontSize: 11, fontWeight: '700', color: '#64748b' },
  landmarkText: { fontSize: 12, color: COLORS.secondary, fontWeight: '600', marginTop: 2 },
  modalActionBar: { padding: 20, borderTopWidth: 1, borderTopColor: '#f1f5f9', backgroundColor: '#fff' }
});

export default BranchesList;
