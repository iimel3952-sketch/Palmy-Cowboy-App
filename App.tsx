import React, { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SQLite from 'expo-sqlite';

type Category = 'Boots' | 'Hats' | 'Bootcut Jeans' | 'Shirts' | 'Belts' | 'More';
type Listing = {
  id: string; title: string; category: Category; price: number; size: string;
  condition: 'New' | 'Like New' | 'Good' | 'Worn'; location: string; seller: string;
  description: string; emoji: string; mine?: boolean; sold?: boolean; demo?: boolean;
};

const CATEGORIES: ('All' | Category)[] = ['All', 'Boots', 'Hats', 'Bootcut Jeans', 'Shirts', 'Belts', 'More'];
const EMOJI: Record<Category, string> = { Boots: '🥾', Hats: '🤠', 'Bootcut Jeans': '👖', Shirts: '👕', Belts: '🪢', More: '⭐' };

const SEED: Listing[] = [
  { id: 'd1', title: 'Square Toe Western Boots', category: 'Boots', price: 145, size: '8', condition: 'Like New', location: 'Gulf Breeze, FL', seller: 'Demo seller', description: 'Sample listing. Replace with your real boots, photos and price.', emoji: '🥾', demo: true },
  { id: 'd2', title: 'Black Felt Cowboy Hat', category: 'Hats', price: 85, size: '7 1/4', condition: 'Good', location: 'Santa Rosa County, FL', seller: 'Demo seller', description: 'Sample listing. Add your real hat here from the Sell tab.', emoji: '🤠', demo: true },
  { id: 'd3', title: 'Bootcut Jeans — Dark Wash', category: 'Bootcut Jeans', price: 55, size: '32x32', condition: 'New', location: 'Gulf Breeze, FL', seller: 'Demo seller', description: 'Sample listing. Bootcut fit made to go over boots.', emoji: '👖', demo: true },
  { id: 'd4', title: 'Pearl Snap Western Shirt', category: 'Shirts', price: 40, size: 'M', condition: 'Like New', location: 'Pensacola, FL', seller: 'Demo seller', description: 'Sample listing.', emoji: '👕', demo: true },
  { id: 'd5', title: 'Tooled Leather Belt', category: 'Belts', price: 35, size: '34', condition: 'Good', location: 'Milton, FL', seller: 'Demo seller', description: 'Sample listing.', emoji: '🪢', demo: true },
  { id: 'd6', title: 'Straw Cowboy Hat', category: 'Hats', price: 45, size: 'L', condition: 'New', location: 'Navarre, FL', seller: 'Demo seller', description: 'Sample listing.', emoji: '🤠', demo: true },
];

let db: SQLite.SQLiteDatabase | null = null;
try {
  db = SQLite.openDatabaseSync('palmy-cowboy.db');
  db.execSync('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT);');
} catch { db = null; }
function load<T>(key: string, fallback: T): T {
  try {
    const row = db?.getFirstSync<{ v: string }>('SELECT v FROM kv WHERE k = ?', [key]);
    return row ? JSON.parse(row.v) as T : fallback;
  } catch { return fallback; }
}
function save(key: string, value: unknown) {
  try { db?.runSync('INSERT OR REPLACE INTO kv (k, v) VALUES (?, ?)', [key, JSON.stringify(value)]); } catch {}
}

export default function App() {
  const [tab, setTab] = useState<'shop' | 'sell' | 'saved' | 'mine'>('shop');
  const [listings, setListings] = useState<Listing[]>(() => load('listings', SEED));
  const [savedIds, setSavedIds] = useState<string[]>(() => load('saved', []));
  const [offers, setOffers] = useState<Record<string, number>>(() => load('offers', {}));
  const [cat, setCat] = useState<'All' | Category>('All');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'new' | 'low' | 'high'>('new');
  const [selected, setSelected] = useState<Listing | null>(null);
  const [offerText, setOfferText] = useState('');
  const [form, setForm] = useState({ title: '', category: 'Boots' as Category, price: '', size: '', condition: 'Good' as Listing['condition'], location: 'Gulf Breeze, FL', description: '' });

  useEffect(() => { save('listings', listings); }, [listings]);
  useEffect(() => { save('saved', savedIds); }, [savedIds]);
  useEffect(() => { save('offers', offers); }, [offers]);

  const visible = useMemo(() => {
    let out = listings.filter(l => (cat === 'All' || l.category === cat) &&
      (l.title + l.category + l.size + l.location).toLowerCase().includes(query.toLowerCase()));
    if (tab === 'saved') out = out.filter(l => savedIds.includes(l.id));
    if (tab === 'mine') out = out.filter(l => l.mine);
    if (sort === 'low') out = [...out].sort((a, b) => a.price - b.price);
    if (sort === 'high') out = [...out].sort((a, b) => b.price - a.price);
    return out;
  }, [listings, cat, query, sort, tab, savedIds]);

  const toggleSave = (id: string) => setSavedIds(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id]);

  const publish = () => {
    const price = parseFloat(form.price);
    if (!form.title.trim() || !price || price <= 0) { Alert.alert('Missing info', 'Add a title and a price to list your item.'); return; }
    const item: Listing = {
      id: 'l' + Date.now(), title: form.title.trim(), category: form.category, price,
      size: form.size.trim() || '—', condition: form.condition, location: form.location.trim() || 'Florida',
      seller: 'Ji', description: form.description.trim() || 'No description yet.', emoji: EMOJI[form.category], mine: true,
    };
    setListings(l => [item, ...l]);
    setForm({ ...form, title: '', price: '', size: '', description: '' });
    setTab('mine');
    Alert.alert('Listed! 🤠', 'Your item is live in the marketplace on this phone.');
  };

  const buy = (l: Listing) => {
    if (l.demo) { Alert.alert('Demo listing', 'This is a sample. Real checkout turns on when payments + seller accounts are connected.'); return; }
    Alert.alert('Reserve this item?', `${l.title} — $${l.price}. Payments are not connected yet, so this reserves it in the app only.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reserve', onPress: () => { setListings(all => all.map(x => x.id === l.id ? { ...x, sold: true } : x)); setSelected(null); Alert.alert('Reserved ✅', 'Marked sold/reserved. Message the seller to finish the deal.'); } },
    ]);
  };

  const makeOffer = (l: Listing) => {
    const amt = parseFloat(offerText);
    if (!amt || amt <= 0) { Alert.alert('Enter an offer', 'Type a dollar amount first.'); return; }
    setOffers(o => ({ ...o, [l.id]: amt })); setOfferText('');
    Alert.alert('Offer sent 💵', `Your $${amt} offer on "${l.title}" is saved in the app.`);
  };

  const card = ({ item }: { item: Listing }) => (
    <Pressable style={s.card} onPress={() => setSelected(item)}>
      <View style={s.thumb}><Text style={s.thumbEmoji}>{item.emoji}</Text>
        {item.sold && <Text style={s.soldBadge}>SOLD</Text>}
        {item.demo && <Text style={s.demoBadge}>DEMO</Text>}
      </View>
      <Text style={s.price}>${item.price}</Text>
      <Text style={s.cardTitle} numberOfLines={2}>{item.title}</Text>
      <Text style={s.meta}>{item.category} · Size {item.size}</Text>
      <Text style={s.meta}>{item.condition} · {item.location}</Text>
      {offers[item.id] ? <Text style={s.offerTag}>Your offer: ${offers[item.id]}</Text> : null}
      <Pressable style={s.saveBtn} onPress={() => toggleSave(item.id)}>
        <Text style={s.saveText}>{savedIds.includes(item.id) ? '❤️ Saved' : '🤍 Save'}</Text>
      </Pressable>
    </Pressable>
  );

  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <View style={s.header}>
        <Text style={s.logo}>🤠 Palmy Cowboy</Text>
        <Text style={s.tag}>Boots · Hats · Bootcut Jeans · More — Buy & Sell</Text>
        <TextInput style={s.search} placeholder="Search boots, hats, size 8…" placeholderTextColor="#a68b6b" value={query} onChangeText={setQuery} />
      </View>

      {tab !== 'sell' ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipRow} contentContainerStyle={s.chipWrap}>
            {CATEGORIES.map(c => (
              <Pressable key={c} style={[s.chip, cat === c && s.chipOn]} onPress={() => setCat(c)}>
                <Text style={[s.chipText, cat === c && s.chipTextOn]}>{c === 'All' ? 'All' : `${EMOJI[c]} ${c}`}</Text>
              </Pressable>
            ))}
            <Pressable style={s.chip} onPress={() => setSort(sort === 'new' ? 'low' : sort === 'low' ? 'high' : 'new')}>
              <Text style={s.chipText}>Sort: {sort === 'new' ? 'Newest' : sort === 'low' ? 'Price ↑' : 'Price ↓'}</Text>
            </Pressable>
          </ScrollView>
          <FlatList data={visible} keyExtractor={l => l.id} renderItem={card} numColumns={2}
            contentContainerStyle={s.grid}
            ListEmptyComponent={<Text style={s.empty}>{tab === 'mine' ? 'No listings yet — tap Sell to list your first item.' : tab === 'saved' ? 'Nothing saved yet — tap 🤍 Save on any listing.' : 'No listings match. Try another search.'}</Text>} />
        </>
      ) : (
        <ScrollView contentContainerStyle={s.form}>
          <Text style={s.formTitle}>Sell an item</Text>
          <Text style={s.label}>Title</Text>
          <TextInput style={s.input} placeholder="e.g. Ariat square toe boots" placeholderTextColor="#a68b6b" value={form.title} onChangeText={t => setForm({ ...form, title: t })} />
          <Text style={s.label}>Category</Text>
          <View style={s.rowWrap}>{(Object.keys(EMOJI) as Category[]).map(c => (
            <Pressable key={c} style={[s.chip, form.category === c && s.chipOn]} onPress={() => setForm({ ...form, category: c })}>
              <Text style={[s.chipText, form.category === c && s.chipTextOn]}>{EMOJI[c]} {c}</Text></Pressable>))}
          </View>
          <Text style={s.label}>Price ($)</Text>
          <TextInput style={s.input} placeholder="120" keyboardType="numeric" placeholderTextColor="#a68b6b" value={form.price} onChangeText={t => setForm({ ...form, price: t })} />
          <Text style={s.label}>Size</Text>
          <TextInput style={s.input} placeholder="Boots 8 · Hat 7 1/4 · Jeans 32x32" placeholderTextColor="#a68b6b" value={form.size} onChangeText={t => setForm({ ...form, size: t })} />
          <Text style={s.label}>Condition</Text>
          <View style={s.rowWrap}>{(['New', 'Like New', 'Good', 'Worn'] as const).map(c => (
            <Pressable key={c} style={[s.chip, form.condition === c && s.chipOn]} onPress={() => setForm({ ...form, condition: c })}>
              <Text style={[s.chipText, form.condition === c && s.chipTextOn]}>{c}</Text></Pressable>))}
          </View>
          <Text style={s.label}>Location</Text>
          <TextInput style={s.input} value={form.location} onChangeText={t => setForm({ ...form, location: t })} />
          <Text style={s.label}>Description</Text>
          <TextInput style={[s.input, s.multiline]} multiline placeholder="Condition details, pickup or shipping…" placeholderTextColor="#a68b6b" value={form.description} onChangeText={t => setForm({ ...form, description: t })} />
          <Pressable style={s.primary} onPress={publish}><Text style={s.primaryText}>List it for sale</Text></Pressable>
          <Text style={s.note}>Listings save on this phone for the Expo test. Public listings + real payments come with the backend step.</Text>
        </ScrollView>
      )}

      <View style={s.tabs}>
        {([['shop', '🛒 Shop'], ['sell', '➕ Sell'], ['saved', '❤️ Saved'], ['mine', '🤠 Mine']] as const).map(([key, label]) => (
          <Pressable key={key} style={s.tabBtn} onPress={() => setTab(key)}>
            <Text style={[s.tabText, tab === key && s.tabOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      <Modal visible={!!selected} animationType="slide" onRequestClose={() => setSelected(null)}>
        {selected && (
          <ScrollView style={s.modal} contentContainerStyle={s.modalBody}>
            <Pressable onPress={() => setSelected(null)}><Text style={s.back}>‹ Back</Text></Pressable>
            <View style={s.bigThumb}><Text style={s.bigEmoji}>{selected.emoji}</Text></View>
            <Text style={s.bigPrice}>${selected.price}{selected.sold ? ' · SOLD' : ''}</Text>
            <Text style={s.bigTitle}>{selected.title}</Text>
            <Text style={s.meta}>{selected.category} · Size {selected.size} · {selected.condition}</Text>
            <Text style={s.meta}>📍 {selected.location} · Seller: {selected.seller}{selected.demo ? ' (demo)' : ''}</Text>
            <Text style={s.desc}>{selected.description}</Text>
            {!selected.sold && <Pressable style={s.primary} onPress={() => buy(selected)}><Text style={s.primaryText}>Buy / Reserve — ${selected.price}</Text></Pressable>}
            <View style={s.offerRow}>
              <TextInput style={[s.input, s.offerInput]} placeholder="Your offer $" keyboardType="numeric" placeholderTextColor="#a68b6b" value={offerText} onChangeText={setOfferText} />
              <Pressable style={s.secondary} onPress={() => makeOffer(selected)}><Text style={s.secondaryText}>Make offer</Text></Pressable>
            </View>
            <Pressable style={s.secondary} onPress={() => toggleSave(selected.id)}>
              <Text style={s.secondaryText}>{savedIds.includes(selected.id) ? '❤️ Saved' : '🤍 Save for later'}</Text></Pressable>
            {selected.mine && (
              <>
                <Pressable style={s.secondary} onPress={() => { setListings(all => all.map(x => x.id === selected.id ? { ...x, sold: !x.sold } : x)); setSelected({ ...selected, sold: !selected.sold }); }}>
                  <Text style={s.secondaryText}>{selected.sold ? 'Mark available again' : 'Mark as sold'}</Text></Pressable>
                <Pressable style={s.danger} onPress={() => { setListings(all => all.filter(x => x.id !== selected.id)); setSelected(null); }}>
                  <Text style={s.dangerText}>Delete listing</Text></Pressable>
              </>
            )}
          </ScrollView>
        )}
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#17100b', paddingTop: 52 },
  header: { paddingHorizontal: 16, paddingBottom: 8 },
  logo: { color: '#f5e6cf', fontSize: 28, fontWeight: '800' },
  tag: { color: '#c9a876', marginTop: 2, marginBottom: 10 },
  search: { backgroundColor: '#2a1c11', color: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#4a3220' },
  chipRow: { maxHeight: 48 },
  chipWrap: { paddingHorizontal: 12, gap: 8, alignItems: 'center' },
  chip: { backgroundColor: '#2a1c11', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: '#4a3220' },
  chipOn: { backgroundColor: '#b45309', borderColor: '#b45309' },
  chipText: { color: '#e8d5b5', fontWeight: '600' },
  chipTextOn: { color: '#fff' },
  grid: { padding: 10, paddingBottom: 90 },
  card: { flex: 1, margin: 6, backgroundColor: '#221610', borderRadius: 16, padding: 10, borderWidth: 1, borderColor: '#3d2817' },
  thumb: { backgroundColor: '#33200f', borderRadius: 12, height: 110, alignItems: 'center', justifyContent: 'center' },
  thumbEmoji: { fontSize: 52 },
  soldBadge: { position: 'absolute', top: 8, left: 8, backgroundColor: '#991b1b', color: '#fff', fontWeight: '800', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  demoBadge: { position: 'absolute', top: 8, right: 8, backgroundColor: '#57534e', color: '#fff', fontWeight: '700', fontSize: 11, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  price: { color: '#fbbf24', fontSize: 20, fontWeight: '800', marginTop: 8 },
  cardTitle: { color: '#f5e6cf', fontWeight: '700', marginTop: 2 },
  meta: { color: '#b89b74', fontSize: 12, marginTop: 3 },
  offerTag: { color: '#4ade80', fontSize: 12, marginTop: 4, fontWeight: '700' },
  saveBtn: { marginTop: 8 },
  saveText: { color: '#e8d5b5', fontWeight: '600' },
  empty: { color: '#b89b74', textAlign: 'center', marginTop: 60, paddingHorizontal: 30 },
  form: { padding: 16, paddingBottom: 110 },
  formTitle: { color: '#f5e6cf', fontSize: 24, fontWeight: '800', marginBottom: 8 },
  label: { color: '#c9a876', fontWeight: '700', marginTop: 14, marginBottom: 6 },
  input: { backgroundColor: '#2a1c11', color: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#4a3220' },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  primary: { backgroundColor: '#b45309', borderRadius: 14, padding: 16, alignItems: 'center', marginTop: 20 },
  primaryText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  secondary: { backgroundColor: '#2a1c11', borderRadius: 14, padding: 14, alignItems: 'center', marginTop: 12, borderWidth: 1, borderColor: '#4a3220' },
  secondaryText: { color: '#e8d5b5', fontWeight: '700' },
  danger: { borderRadius: 14, padding: 14, alignItems: 'center', marginTop: 12, borderWidth: 1, borderColor: '#991b1b' },
  dangerText: { color: '#f87171', fontWeight: '700' },
  note: { color: '#8a7355', fontSize: 12, marginTop: 14, textAlign: 'center' },
  tabs: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', backgroundColor: '#1f140d', borderTopWidth: 1, borderTopColor: '#3d2817', paddingBottom: 24, paddingTop: 10 },
  tabBtn: { flex: 1, alignItems: 'center' },
  tabText: { color: '#a68b6b', fontWeight: '700' },
  tabOn: { color: '#fbbf24' },
  modal: { flex: 1, backgroundColor: '#17100b' },
  modalBody: { padding: 16, paddingTop: 56, paddingBottom: 60 },
  back: { color: '#fbbf24', fontSize: 17, fontWeight: '700', marginBottom: 12 },
  bigThumb: { backgroundColor: '#33200f', borderRadius: 20, height: 240, alignItems: 'center', justifyContent: 'center' },
  bigEmoji: { fontSize: 110 },
  bigPrice: { color: '#fbbf24', fontSize: 30, fontWeight: '800', marginTop: 16 },
  bigTitle: { color: '#f5e6cf', fontSize: 24, fontWeight: '800', marginTop: 4 },
  desc: { color: '#d6c2a3', marginTop: 14, lineHeight: 21 },
  offerRow: { flexDirection: 'row', gap: 10, alignItems: 'stretch' },
  offerInput: { flex: 1, marginTop: 12 },
});
