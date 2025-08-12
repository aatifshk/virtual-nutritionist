
import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, Alert, TextInput, Platform, StyleSheet, SafeAreaView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Provider as PaperProvider, Button, FAB, Modal, Portal, Card } from 'react-native-paper';

// Configure notification handler (show when app is foreground)
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: false, shouldSetBadge: false }),
});

const STORAGE_KEYS = { REMINDERS: 'vn_reminders_v1', MEALS: 'vn_meals_v1' };

const defaultReminders = [
  { id: 'r1', time: '07:00', title: 'Warm water + soaked methi' },
  { id: 'r2', time: '07:15', title: 'Mobility stretches (5 min)' },
  { id: 'r3', time: '08:15', title: 'Breakfast: Besan chilla + curd' },
  { id: 'r4', time: '08:45', title: '10 min walk' },
  { id: 'r5', time: '13:30', title: 'Lunch: Multigrain roti + dal/sabzi' },
  { id: 'r6', time: '18:00', title: 'Workout (20-30 min)' },
  { id: 'r7', time: '20:00', title: 'Dinner: Grilled protein + salad' }
];

const defaultMeals = [
  { id: 'm1', name: 'Besan Chilla + Curd', info: 'Besan pancake with spinach; serve with low-fat curd', alternatives: ['Moong dal chilla', 'Vegetable omelette'] },
  { id: 'm2', name: 'Multigrain Roti + Grilled Chicken', info: '1-2 rotis with 100g grilled chicken and sabzi', alternatives: ['Grilled fish', 'Paneer tikka'] },
  { id: 'm3', name: 'Moong Dal Chilla + Salad', info: 'Protein rich chilla with salad', alternatives: ['Sprouted moong salad', 'Tofu scramble'] }
];

export default function App() {
  const [reminders, setReminders] = useState([]);
  const [meals, setMeals] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState(null);
  const [timeInput, setTimeInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [selectedTab, setSelectedTab] = useState('today');

  useEffect(() => {
    loadData();
    registerForPushNotificationsAsync();
    const subscription = Notifications.addNotificationReceivedListener(notification => {
      // you can update UI or badge here
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    // whenever reminders change, schedule notifications
    scheduleAllReminders();
    saveReminders();
  }, [reminders]);

  useEffect(() => {
    saveMeals();
  }, [meals]);

  async function loadData() {
    try {
      const r = await AsyncStorage.getItem(STORAGE_KEYS.REMINDERS);
      const m = await AsyncStorage.getItem(STORAGE_KEYS.MEALS);
      setReminders(r ? JSON.parse(r) : defaultReminders);
      setMeals(m ? JSON.parse(m) : defaultMeals);
    } catch (e) {
      console.warn('Load error', e);
      setReminders(defaultReminders);
      setMeals(defaultMeals);
    }
  }

  async function saveReminders() {
    await AsyncStorage.setItem(STORAGE_KEYS.REMINDERS, JSON.stringify(reminders));
  }
  async function saveMeals() {
    await AsyncStorage.setItem(STORAGE_KEYS.MEALS, JSON.stringify(meals));
  }

  function timePartsToTrigger(timeStr) {
    const [hh, mm] = timeStr.split(':').map(s => parseInt(s,10));
    return { hour: hh, minute: mm };
  }

  async function scheduleAllReminders() {
    // cancel previous scheduled notifications (simple approach)
    try { await Notifications.cancelAllScheduledNotificationsAsync(); } catch (e) {}
    for (const r of reminders) {
      const trigger = timePartsToTrigger(r.time);
      try {
        await Notifications.scheduleNotificationAsync({
          content: { title: r.title, body: 'Tap the app to mark done or view details.' },
          trigger: { hour: trigger.hour, minute: trigger.minute, repeats: true }
        });
      } catch (e) {
        console.warn('Schedule err', e);
      }
    }
  }

  async function registerForPushNotificationsAsync() {
    if (Device.isDevice) {
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== 'granted') {
        await Notifications.requestPermissionsAsync();
      }
    } else {
      console.warn('Must use physical device for notifications');
    }
  }

  function addReminder(time, title) {
    const id = 'r' + Date.now().toString().slice(-6);
    setReminders(prev => [...prev, { id, time, title }].sort((a,b)=>a.time.localeCompare(b.time)));
  }

  function deleteReminder(id) {
    setReminders(prev => prev.filter(x=>x.id!==id));
  }

  function openAddModal() {
    setEditing(null);
    setTimeInput('07:00');
    setTitleInput('');
    setModalVisible(true);
  }
  function openEditModal(rem) {
    setEditing(rem.id);
    setTimeInput(rem.time);
    setTitleInput(rem.title);
    setModalVisible(true);
  }
  function saveModal() {
    if (!titleInput || !timeInput) { Alert.alert('Fill both time and title'); return; }
    if (editing) {
      setReminders(prev => prev.map(r => r.id===editing ? { ...r, time: timeInput, title: titleInput } : r).sort((a,b)=>a.time.localeCompare(b.time)));
    } else {
      addReminder(timeInput, titleInput);
    }
    setModalVisible(false);
  }

  function renderReminder({ item }) {
    return (
      <Card style={{ margin:8 }}>
        <Card.Title title={item.title} subtitle={item.time} />
        <Card.Actions>
          <Button onPress={() => openEditModal(item)}>Edit</Button>
          <Button onPress={() => { Alert.alert('Delete', 'Delete this reminder?', [{text:'Cancel'},{text:'Delete', onPress:()=>deleteReminder(item.id)}]) }}>Delete</Button>
        </Card.Actions>
      </Card>
    );
  }

  function renderMeal({ item }) {
    return (
      <Card style={{ margin:8 }}>
        <Card.Title title={item.name} subtitle={item.info} />
        <Card.Content>
          <Text>Alternatives: {item.alternatives.join(', ')}</Text>
        </Card.Content>
      </Card>
    );
  }

  return (
    <PaperProvider>
      <SafeAreaView style={{ flex:1 }}>
        <View style={{ flexDirection:'row', justifyContent:'space-around', padding:8 }}>
          <Button mode={selectedTab==='today'?'contained':'outlined'} onPress={()=>setSelectedTab('today')}>Today's Plan</Button>
          <Button mode={selectedTab==='meals'?'contained':'outlined'} onPress={()=>setSelectedTab('meals')}>Meals</Button>
          <Button mode={selectedTab==='settings'?'contained':'outlined'} onPress={()=>setSelectedTab('settings')}>Settings</Button>
        </View>

        {selectedTab==='today' && (
          <View style={{ flex:1, padding:8 }}>
            <Text style={{ fontSize:18, fontWeight:'bold', margin:6 }}>Today's reminders</Text>
            <FlatList data={reminders} keyExtractor={i=>i.id} renderItem={renderReminder} />
            <FAB style={styles.fab} icon="plus" onPress={openAddModal} label="Add" />
          </View>
        )}

        {selectedTab==='meals' && (
          <View style={{ flex:1, padding:8 }}>
            <Text style={{ fontSize:18, fontWeight:'bold', margin:6 }}>Meal Library</Text>
            <FlatList data={meals} keyExtractor={i=>i.id} renderItem={renderMeal} />
          </View>
        )}

        {selectedTab==='settings' && (
          <View style={{ padding:12 }}>
            <Text style={{ fontSize:16, fontWeight:'bold' }}>Settings</Text>
            <Text style={{ marginTop:8 }}>All data is stored locally on your device. No internet required.</Text>
            <Button style={{ marginTop:12 }} mode="contained" onPress={async ()=>{ await Notifications.cancelAllScheduledNotificationsAsync(); Alert.alert('Cancelled', 'All scheduled notifications cancelled'); }}>Cancel Notifications</Button>
            <Button style={{ marginTop:12 }} mode="outlined" onPress={async ()=>{ await scheduleAllReminders(); Alert.alert('Scheduled', 'Rescheduled all reminders'); }}>Reschedule Now</Button>
          </View>
        )}

        <Portal>
          <Modal visible={modalVisible} onDismiss={()=>setModalVisible(false)} contentContainerStyle={modalStyle.container}>
            <Text style={{ fontSize:16, fontWeight:'bold' }}>{editing ? 'Edit reminder' : 'Add reminder'}</Text>
            <TextInput value={timeInput} onChangeText={setTimeInput} placeholder="HH:MM" style={modalStyle.input} />
            <TextInput value={titleInput} onChangeText={setTitleInput} placeholder="Title" style={modalStyle.input} />
            <View style={{ flexDirection:'row', justifyContent:'space-between' }}>
              <Button onPress={()=>setModalVisible(false)}>Cancel</Button>
              <Button mode="contained" onPress={saveModal}>Save</Button>
            </View>
          </Modal>
        </Portal>
      </SafeAreaView>
    </PaperProvider>
  );
}

const modalStyle = {
  container: { backgroundColor:'white', padding:20, margin:20, borderRadius:8 },
  input: { borderWidth:1, borderColor:'#ddd', padding:8, marginTop:10, borderRadius:6 }
};

const styles = StyleSheet.create({
  fab: { position:'absolute', right:16, bottom:16 }
});
