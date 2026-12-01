import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { View, Text as RNText, TextInput as RNInput, Pressable, ScrollView, Modal, Share, Alert, Platform, StyleSheet, useColorScheme } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';

/* ---------- theme ---------- */
const FONT = Platform.select({ web: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif', default: undefined });
const light = { bg: '#F2F2F7', card: '#FFFFFF', ink: '#1C1C1E', mute: '#8E8E93', line: '#E5E5EA', fill: '#E9E9EE', acc: '#007AFF', accSoft: '#E5F0FF', good: '#34C759', goodSoft: '#E6F7EA', warn: '#FF9500', warnSoft: '#FFF1DC', bad: '#FF3B30', badSoft: '#FFE7E5', shadow: '0 1px 2px rgba(0,0,0,0.04), 0 6px 20px rgba(0,0,0,0.05)' };
const dark = { bg: '#000000', card: '#1C1C1E', ink: '#F2F2F7', mute: '#98989F', line: '#38383A', fill: '#2C2C2E', acc: '#0A84FF', accSoft: '#10294A', good: '#30D158', goodSoft: '#12301B', warn: '#FF9F0A', warnSoft: '#3A2808', bad: '#FF453A', badSoft: '#3D1512', shadow: 'none' };
const Ctx = createContext(null);
const useT = () => useContext(Ctx);

const Text = ({ style, ...p }) => <RNText style={[{ fontFamily: FONT }, style]} {...p} />;
const Input = ({ style, ...p }) => { const { c } = useT(); return <RNInput placeholderTextColor={c.mute} style={[{ fontFamily: FONT, color: c.ink }, style]} {...p} />; };
const Press = ({ style, ...p }) => <Pressable style={({ pressed }) => [style, pressed && { opacity: 0.55 }]} {...p} />;

/* ---------- data ---------- */
const KEY = 'trackmypath.v1';
const uid = () => Math.random().toString(36).slice(2, 9);
const seed = {
  sections: [{ id: 's1', name: 'Courses', type: 'progress' }, { id: 's2', name: 'Applications', type: 'apply' }],
  items: { s1: [], s2: [] },
};
const daysLeft = (d) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '')) return null;
  const t = new Date(); t.setHours(0, 0, 0, 0);
  return Math.round((new Date(d + 'T00:00:00') - t) / 864e5);
};
const pct = (i) => (Number(i.total) > 0 ? Math.min(100, Math.round((Number(i.done) / Number(i.total)) * 100)) : 0);

/* ---------- app ---------- */
export default function App() {
  const scheme = useColorScheme();
  const c = scheme === 'dark' ? dark : light;
  const s = useMemo(() => makeStyles(c), [c]);
  const [data, setData] = useState(null);
  const [sid, setSid] = useState('s1');
  const [form, setForm] = useState(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');

  useEffect(() => { AsyncStorage.getItem(KEY).then((v) => setData(v ? JSON.parse(v) : seed)).catch(() => setData(seed)); }, []);
  useEffect(() => { if (data) AsyncStorage.setItem(KEY, JSON.stringify(data)).catch(() => {}); }, [data]);

  if (!data) return null;
  const section = data.sections.find((x) => x.id === sid) || data.sections[0];
  const items = data.items[section.id] || [];
  const isApply = section.type === 'apply';

  const setItems = (fn) => setData((d) => ({ ...d, items: { ...d.items, [section.id]: fn(d.items[section.id] || []) } }));
  const saveItem = (it) => setItems((l) => (l.some((x) => x.id === it.id) ? l.map((x) => (x.id === it.id ? it : x)) : [it, ...l]));
  const patch = (id, p) => setItems((l) => l.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const removeItem = (id) => setItems((l) => l.filter((x) => x.id !== id));
  const saveSection = (n) => {
    setData((d) => d.sections.some((x) => x.id === n.id)
      ? { ...d, sections: d.sections.map((x) => (x.id === n.id ? { ...x, name: n.name } : x)) }
      : { sections: [...d.sections, n], items: { ...d.items, [n.id]: [] } });
    setSid(n.id);
  };
  const removeSection = (id) => {
    setSid(data.sections.find((x) => x.id !== id)?.id);
    setData((d) => { const it = { ...d.items }; delete it[id]; return { sections: d.sections.filter((x) => x.id !== id), items: it }; });
  };
  const exportData = () => Share.share({ message: JSON.stringify(data, null, 2), title: 'TrackMyPath backup' });
  const newItem = () => setForm({ kind: 'item', value: { id: uid(), applied: true, done: '0', total: '' } });

  const stats = isApply
    ? [[items.length, 'Total'], [items.filter((i) => i.applied && !i.examDone).length, 'Exam pending'], [items.filter((i) => i.examDone && !i.resultOut).length, 'Waiting result']]
    : [[items.length, 'Courses'], [(items.length ? Math.round(items.reduce((a, i) => a + pct(i), 0) / items.length) : 0) + '%', 'Average'], [items.filter((i) => pct(i) === 100).length, 'Finished']];

  const visible = items.filter((i) => {
    if (q && !Object.values(i).join(' ').toLowerCase().includes(q.toLowerCase())) return false;
    if (!isApply) return true;
    if (filter === 'exam') return i.applied && !i.examDone;
    if (filter === 'result') return i.examDone && !i.resultOut;
    if (filter === 'out') return i.resultOut;
    return true;
  });
  const groups = {};
  if (!isApply) visible.forEach((i) => { const k = i.category || 'Uncategorised'; (groups[k] = groups[k] || []).push(i); });

  return (
    <Ctx.Provider value={{ c, s }}>
      <SafeAreaProvider>
        <SafeAreaView style={s.root}>
          <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={s.page}>
              <View style={s.headRow}>
                <Text style={s.large}>TrackMyPath</Text>
                <Press onPress={exportData} style={s.softBtn}><Text style={s.softBtnText}>Backup</Text></Press>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }}>
                <View style={s.segment}>
                  {data.sections.map((x) => (
                    <Press key={x.id} onPress={() => { setSid(x.id); setFilter('all'); setQ(''); }} style={[s.seg, x.id === section.id && s.segOn]}>
                      <Text style={[s.segText, x.id === section.id && { color: c.ink, fontWeight: '600' }]}>{x.name}</Text>
                    </Press>
                  ))}
                  <Press onPress={() => setForm({ kind: 'section', value: { name: '', type: 'progress' } })} style={s.seg}>
                    <Text style={[s.segText, { color: c.acc, fontWeight: '600' }]}>+ Section</Text>
                  </Press>
                </View>
              </ScrollView>

              <View style={s.stats}>
                {stats.map(([n, l]) => (
                  <View key={l} style={s.stat}><Text style={s.statNum}>{n}</Text><Text style={s.statLabel}>{l}</Text></View>
                ))}
              </View>

              <View style={s.searchRow}>
                <Input value={q} onChangeText={setQ} placeholder="Search" style={s.search} />
                <Press onPress={() => setForm({ kind: 'section', value: { ...section, edit: true } })} style={{ marginLeft: 12 }}>
                  <Text style={s.linkText}>Edit section</Text>
                </Press>
              </View>

              {isApply && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginTop: 12 }}>
                  {[['all', 'All'], ['exam', 'Exam pending'], ['result', 'Waiting result'], ['out', 'Result out']].map(([k, l]) => (
                    <Press key={k} onPress={() => setFilter(k)} style={[s.chip, filter === k && s.chipOn]}>
                      <Text style={[s.chipText, filter === k && { color: '#fff' }]}>{l}</Text>
                    </Press>
                  ))}
                </ScrollView>
              )}

              {visible.length === 0 && (
                <View style={s.emptyCard}>
                  <Text style={s.emptyTitle}>{items.length ? 'No matches' : isApply ? 'No applications yet' : 'No courses yet'}</Text>
                  <Text style={s.emptyText}>{items.length ? 'Try a different search or filter.' : isApply ? 'Add the first place you applied to and tick off each stage.' : 'Add a course to start tracking your progress.'}</Text>
                </View>
              )}

              {isApply
                ? visible.map((i) => <ApplyCard key={i.id} i={i} patch={patch} edit={() => setForm({ kind: 'item', value: i })} />)
                : Object.keys(groups).map((cat) => (
                    <View key={cat}>
                      <Text style={s.group}>{cat}</Text>
                      {groups[cat].map((i) => <CourseCard key={i.id} i={i} patch={patch} edit={() => setForm({ kind: 'item', value: i })} />)}
                    </View>
                  ))}
              <View style={{ height: 110 }} />
            </View>
          </ScrollView>

          <View style={s.fabWrap} pointerEvents="box-none">
            <Press onPress={newItem} style={s.fab}><Text style={s.fabText}>{isApply ? 'Add application' : 'Add course'}</Text></Press>
          </View>

          {form && form.kind === 'item' && (
            <ItemForm apply={isApply} init={form.value} categories={[...new Set(items.map((i) => i.category).filter(Boolean))]}
              onClose={() => setForm(null)} onSave={(v) => { saveItem(v); setForm(null); }}
              onDelete={items.some((x) => x.id === form.value.id) ? () => { removeItem(form.value.id); setForm(null); } : null} />
          )}
          {form && form.kind === 'section' && (
            <SectionForm init={form.value} canDelete={!!form.value.edit && data.sections.length > 1} onClose={() => setForm(null)}
              onSave={(v) => { saveSection({ id: v.id || uid(), name: (v.name || '').trim() || 'Untitled', type: v.type }); setForm(null); }}
              onDelete={() => Alert.alert('Delete this section?', 'Everything inside it will be removed.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: () => { removeSection(form.value.id); setForm(null); } }])} />
          )}
        </SafeAreaView>
      </SafeAreaProvider>
    </Ctx.Provider>
  );
}

/* ---------- cards ---------- */
function CourseCard({ i, patch, edit }) {
  const { c, s } = useT();
  const p = pct(i);
  const step = (n) => patch(i.id, { done: String(Math.max(0, Math.min(Number(i.total) || 9999, Number(i.done || 0) + n))) });
  return (
    <Press onPress={edit} style={s.card}>
      <View style={s.between}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={s.title}>{i.name}</Text>
          {!!i.platform && <Text style={s.meta}>{i.platform}</Text>}
        </View>
        <Text style={[s.pct, p === 100 && { color: c.good }]}>{p}%</Text>
      </View>
      <View style={s.bar}><View style={[s.barFill, { width: `${p}%` }, p === 100 && { backgroundColor: c.good }]} /></View>
      <View style={s.between}>
        <Text style={s.meta}>{i.done || 0} of {i.total || '?'} lessons</Text>
        <View style={s.row}>
          <Press onPress={() => step(-1)} style={s.round}><Text style={s.roundText}>−</Text></Press>
          <Press onPress={() => step(1)} style={[s.round, { marginLeft: 10, backgroundColor: c.acc }]}><Text style={[s.roundText, { color: '#fff' }]}>+</Text></Press>
        </View>
      </View>
    </Press>
  );
}

function Stage({ on, label, onPress }) {
  const { c, s } = useT();
  return (
    <Press onPress={onPress} style={[s.stage, on && { backgroundColor: c.accSoft }]}>
      <Text style={[s.stageText, on && { color: c.acc, fontWeight: '600' }]}>{on ? '✓ ' : ''}{label}</Text>
    </Press>
  );
}

function ApplyCard({ i, patch, edit }) {
  const { c, s } = useT();
  const dl = daysLeft(i.deadline);
  let badge = null;
  if (i.deadline && !i.applied && dl !== null) {
    if (dl < 0) badge = { t: 'Deadline passed', fg: c.bad, bg: c.badSoft };
    else if (dl <= 3) badge = { t: dl === 0 ? 'Due today' : `${dl} day${dl > 1 ? 's' : ''} left`, fg: c.warn, bg: c.warnSoft };
  }
  const tones = { Selected: [c.good, c.goodSoft], Waiting: [c.warn, c.warnSoft], Rejected: [c.bad, c.badSoft] };
  return (
    <View style={s.card}>
      <Press onPress={edit}>
        <View style={s.between}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={s.title}>{i.place}</Text>
            {!!i.position && <Text style={s.meta}>{i.position}</Text>}
          </View>
          {badge && <View style={[s.badge, { backgroundColor: badge.bg }]}><Text style={[s.badgeText, { color: badge.fg }]}>{badge.t}</Text></View>}
        </View>
        <Text style={[s.meta, { marginTop: 10 }]}>
          {i.appliedOn ? `Applied ${i.appliedOn}` : 'Not applied yet'}{i.deadline ? `   Deadline ${i.deadline}` : ''}
        </Text>
      </Press>
      <View style={s.stages}>
        <Stage on={i.applied} label="Applied" onPress={() => patch(i.id, { applied: !i.applied })} />
        <Stage on={i.examDone} label="Exam done" onPress={() => patch(i.id, { examDone: !i.examDone })} />
        <Stage on={i.resultOut} label="Result out" onPress={() => patch(i.id, { resultOut: !i.resultOut })} />
      </View>
      {i.resultOut && (
        <View style={[s.stages, { marginTop: 8 }]}>
          {Object.keys(tones).map((o) => {
            const on = i.outcome === o;
            return (
              <Press key={o} onPress={() => patch(i.id, { outcome: o })} style={[s.stage, { backgroundColor: on ? tones[o][1] : c.fill }]}>
                <Text style={[s.stageText, on && { color: tones[o][0], fontWeight: '600' }]}>{o}</Text>
              </Press>
            );
          })}
        </View>
      )}
    </View>
  );
}

/* ---------- forms ---------- */
function Sheet({ title, onClose, onSave, saveDisabled, children }) {
  const { s } = useT();
  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={s.root}>
        <View style={s.sheetBar}>
          <Press onPress={onClose}><Text style={s.linkText}>Cancel</Text></Press>
          <Text style={s.sheetTitle}>{title}</Text>
          <Press onPress={onSave} disabled={saveDisabled}><Text style={[s.linkText, { fontWeight: '700' }, saveDisabled && { opacity: 0.35 }]}>Save</Text></Press>
        </View>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <View style={s.sheetBody}>{children}</View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function Row({ label, last, ...p }) {
  const { s } = useT();
  return (
    <View style={[s.field, !last && s.fieldLine]}>
      <Text style={s.fieldLabel}>{label}</Text>
      <Input style={[s.fieldInput, p.multiline && { minHeight: 64, textAlignVertical: 'top' }]} {...p} />
    </View>
  );
}

function ItemForm({ apply, init, categories, onClose, onSave, onDelete }) {
  const { s } = useT();
  const [v, setV] = useState(init);
  const set = (k) => (t) => setV((x) => ({ ...x, [k]: t }));
  const ok = ((apply ? v.place : v.name) || '').trim().length > 0;
  return (
    <Sheet title={apply ? 'Application' : 'Course'} onClose={onClose} onSave={() => onSave(v)} saveDisabled={!ok}>
      {apply ? (
        <View style={s.group2}>
          <Row label="Place" placeholder="Company, university…" value={v.place} onChangeText={set('place')} />
          <Row label="Position" placeholder="Role or program" value={v.position} onChangeText={set('position')} />
          <Row label="Applied on" placeholder="2026-12-31" value={v.appliedOn} onChangeText={set('appliedOn')} />
          <Row label="Deadline" placeholder="2026-12-31" value={v.deadline} onChangeText={set('deadline')} />
          <Row label="Link" placeholder="https://" autoCapitalize="none" value={v.link} onChangeText={set('link')} />
          <Row last label="Note" multiline value={v.note} onChangeText={set('note')} />
        </View>
      ) : (
        <>
          <View style={s.group2}>
            <Row label="Name" placeholder="Course name" value={v.name} onChangeText={set('name')} />
            <Row label="Category" placeholder="Programming, English…" value={v.category} onChangeText={set('category')} />
            <Row label="Platform" placeholder="Udemy, YouTube…" value={v.platform} onChangeText={set('platform')} />
            <Row label="Done" keyboardType="number-pad" value={String(v.done ?? '')} onChangeText={set('done')} />
            <Row label="Total" keyboardType="number-pad" value={String(v.total ?? '')} onChangeText={set('total')} />
            <Row last label="Note" multiline value={v.note} onChangeText={set('note')} />
          </View>
          {categories.length > 0 && (
            <View style={[s.chipsWrap]}>
              {categories.map((x) => <Press key={x} onPress={() => set('category')(x)} style={s.chip}><Text style={s.chipText}>{x}</Text></Press>)}
            </View>
          )}
        </>
      )}
      {onDelete && <Press onPress={onDelete} style={s.dangerBtn}><Text style={s.dangerText}>Delete</Text></Press>}
    </Sheet>
  );
}

function SectionForm({ init, canDelete, onClose, onSave, onDelete }) {
  const { c, s } = useT();
  const [v, setV] = useState(init);
  const types = [['progress', 'Progress', 'Lessons done out of total, grouped by category.'], ['apply', 'Applications', 'Deadline, applied date and tick stages up to result.']];
  return (
    <Sheet title={init.edit ? 'Edit section' : 'New section'} onClose={onClose} onSave={() => onSave(v)} saveDisabled={!(v.name || '').trim()}>
      <View style={s.group2}><Row last label="Name" placeholder="Section name" value={v.name} onChangeText={(t) => setV({ ...v, name: t })} /></View>
      {!init.edit && (
        <View style={{ marginTop: 20 }}>
          <Text style={s.group}>Works like</Text>
          {types.map(([k, n, d]) => (
            <Press key={k} onPress={() => setV({ ...v, type: k })} style={[s.card, { borderWidth: 2, borderColor: v.type === k ? c.acc : 'transparent' }]}>
              <Text style={s.title}>{n}</Text><Text style={s.meta}>{d}</Text>
            </Press>
          ))}
        </View>
      )}
      {canDelete && <Press onPress={onDelete} style={s.dangerBtn}><Text style={s.dangerText}>Delete section</Text></Press>}
    </Sheet>
  );
}

/* ---------- styles ---------- */
const makeStyles = (c) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.bg },
  scroll: { alignItems: 'center' },
  page: { width: '100%', maxWidth: 720, paddingHorizontal: 20, paddingTop: 8 },
  headRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  large: { fontSize: 34, fontWeight: '700', color: c.ink, letterSpacing: 0.3 },
  softBtn: { backgroundColor: c.accSoft, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  softBtnText: { color: c.acc, fontSize: 14, fontWeight: '600' },
  linkText: { color: c.acc, fontSize: 16 },
  segment: { flexDirection: 'row', backgroundColor: c.fill, borderRadius: 12, padding: 3 },
  seg: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 9 },
  segOn: { backgroundColor: c.card, boxShadow: c.shadow === 'none' ? undefined : '0 1px 3px rgba(0,0,0,0.12)' },
  segText: { fontSize: 14, color: c.mute },
  stats: { flexDirection: 'row', marginTop: 16, gap: 10 },
  stat: { flex: 1, backgroundColor: c.card, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 14, boxShadow: c.shadow },
  statNum: { fontSize: 26, fontWeight: '700', color: c.ink },
  statLabel: { fontSize: 12, color: c.mute, marginTop: 2 },
  searchRow: { flexDirection: 'row', alignItems: 'center', marginTop: 16 },
  search: { flex: 1, backgroundColor: c.fill, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16 },
  chip: { backgroundColor: c.fill, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, marginRight: 8 },
  chipOn: { backgroundColor: c.acc },
  chipText: { fontSize: 14, color: c.ink },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 12, rowGap: 8 },
  group: { fontSize: 20, fontWeight: '700', color: c.ink, marginTop: 24, marginBottom: 2 },
  card: { backgroundColor: c.card, borderRadius: 18, padding: 16, marginTop: 12, boxShadow: c.shadow },
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 17, fontWeight: '600', color: c.ink },
  meta: { fontSize: 13, color: c.mute, marginTop: 2 },
  pct: { fontSize: 20, fontWeight: '700', color: c.acc },
  bar: { height: 8, backgroundColor: c.fill, borderRadius: 4, marginVertical: 14, overflow: 'hidden' },
  barFill: { height: 8, backgroundColor: c.acc, borderRadius: 4 },
  round: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' },
  roundText: { fontSize: 20, color: c.ink, marginTop: -2 },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  badgeText: { fontSize: 12, fontWeight: '600' },
  stages: { flexDirection: 'row', gap: 8, marginTop: 14 },
  stage: { flex: 1, backgroundColor: c.fill, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  stageText: { fontSize: 13, color: c.ink },
  emptyCard: { backgroundColor: c.card, borderRadius: 18, padding: 22, marginTop: 24, boxShadow: c.shadow },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: c.ink },
  emptyText: { fontSize: 14, color: c.mute, marginTop: 4, lineHeight: 20 },
  fabWrap: { position: 'absolute', left: 0, right: 0, bottom: 24, alignItems: 'center' },
  fab: { backgroundColor: c.acc, borderRadius: 999, paddingHorizontal: 26, paddingVertical: 15, boxShadow: '0 8px 24px rgba(0,122,255,0.35)' },
  fabText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  sheetBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14 },
  sheetTitle: { fontSize: 17, fontWeight: '600', color: c.ink },
  sheetBody: { width: '100%', maxWidth: 560, paddingHorizontal: 20, paddingBottom: 40 },
  group2: { backgroundColor: c.card, borderRadius: 16, overflow: 'hidden' },
  field: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, minHeight: 50 },
  fieldLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line },
  fieldLabel: { width: 92, fontSize: 16, color: c.ink },
  fieldInput: { flex: 1, fontSize: 16, paddingVertical: 12 },
  dangerBtn: { backgroundColor: c.card, borderRadius: 16, paddingVertical: 15, alignItems: 'center', marginTop: 24 },
  dangerText: { color: c.bad, fontSize: 16, fontWeight: '600' },
});
