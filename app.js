// ---------- Storage keys ----------
const K_CURRENT = 'gymlog_current';
const K_HISTORY = 'gymlog_history';
const K_TIMER = 'gymlog_timer';
const K_CLIENT_ID = 'gymlog_client_id';
const K_WEIGHT_UNIT = 'gymlog_weight_unit';
const K_LAST_EMAIL = 'gymlog_last_email';
const K_DISPLAY_NAME = 'gymlog_display_name';
const K_ACCESS_TOKEN = 'gymlog_access_token';
const K_TOKEN_EXPIRY = 'gymlog_token_expiry';
const K_USER_PICTURE = 'gymlog_user_picture';
const K_SESSION_STARTED = 'gymlog_session_started'; // legacy: the old 3-hour cap; only ever cleaned up now
const K_PENDING_DELETES = 'gymlog_pending_deletes';
const K_EXERCISE_DICT = 'gymlog_exercise_dict';
const K_ACTIVE_IDENTITY = 'gymlog_active_identity';
const K_BODYWEIGHT_LOG = 'gymlog_bodyweight_log';
const K_DELETED_IDS = 'gymlog_deleted_ids';   // workouts the user deleted — never restore these
const K_BW_DELETED = 'gymlog_bw_deleted';     // body-weight dates the user deleted
// Notes for days without a workout, { 'YYYY-MM-DD': text }. Kept apart from
// history on purpose, so a sick day never counts as a day trained.
const K_REST_NOTES = 'gymlog_rest_notes';
const K_REST_NOTES_DELETED = 'gymlog_rest_notes_deleted';
const K_SICK_DAYS = 'gymlog_sick_days'; // rest days marked sick, { 'YYYY-MM-DD': true }
const LOCAL_IDENTITY = '__local__'; // signed-out / never-signed-in device data
function sheetIdKey(email){ return 'gymlog_sheet_id_' + email; }
function identityBackupKey(identity){ return 'gymlog_identity_backup_' + identity; }

// ---------- State ----------
let current = loadCurrent();
let history = loadHistory();
let timer = loadTimer();
let exerciseDict = loadExerciseDict();
let bodyweightLog = loadBodyweightLog();
let restNotes = loadRestNotes();
function loadRestNotes(){ try{ const r = localStorage.getItem(K_REST_NOTES); if(r) return JSON.parse(r) || {}; }catch(e){} return {}; }
let sickDays = loadSickDays();
function loadSickDays(){ try{ const r = localStorage.getItem(K_SICK_DAYS); if(r) return JSON.parse(r) || {}; }catch(e){} return {}; }
function saveRestNotes(){
  localStorage.setItem(K_REST_NOTES, JSON.stringify(restNotes));
  localStorage.setItem(K_SICK_DAYS, JSON.stringify(sickDays));
}
// Every date with something recorded for a rest day: a note, a sick mark, or both.
function restDayKeys(){ return [...new Set(Object.keys(restNotes).concat(Object.keys(sickDays)))]; }

function loadBodyweightLog(){ try{ const r=localStorage.getItem(K_BODYWEIGHT_LOG); if(r) return JSON.parse(r); }catch(e){} return []; }
function saveBodyweightLog(){ localStorage.setItem(K_BODYWEIGHT_LOG, JSON.stringify(bodyweightLog)); }

function loadCurrent(){ try{ const r=localStorage.getItem(K_CURRENT); if(r) return JSON.parse(r); }catch(e){} return { exercises: [] }; }
function saveCurrent(){ localStorage.setItem(K_CURRENT, JSON.stringify(current)); }
function loadHistory(){ try{ const r=localStorage.getItem(K_HISTORY); if(r) return JSON.parse(r); }catch(e){} return []; }
function saveHistory(){ localStorage.setItem(K_HISTORY, JSON.stringify(history)); }
function loadList(key){ try{ const r = localStorage.getItem(key); if(r) return JSON.parse(r); }catch(e){} return []; }
function saveList(key, list){ localStorage.setItem(key, JSON.stringify(list.slice(-2000))); }
// An entry is dirty until the exact version now on this device has reached the
// Sheet; `rev` lets an upload notice that the entry changed while it ran.
function markDirty(entry){ entry.rev = (entry.rev || 0) + 1; entry.synced = false; }
function loadTimer(){ try{ const r=localStorage.getItem(K_TIMER); if(r) return JSON.parse(r); }catch(e){} return { running:false, elapsedMs:0, startedAt:null }; }
function saveTimer(){ localStorage.setItem(K_TIMER, JSON.stringify(timer)); }
function loadPendingDeletes(){ try{ const r=localStorage.getItem(K_PENDING_DELETES); if(r) return JSON.parse(r); }catch(e){} return []; }
function savePendingDeletes(list){ localStorage.setItem(K_PENDING_DELETES, JSON.stringify(list)); }
function loadExerciseDict(){
  try{
    const r = localStorage.getItem(K_EXERCISE_DICT);
    if(r){
      const parsed = JSON.parse(r);
      // Migrate the old plain-string-array format to {name, muscle}.
      return parsed.map(item => typeof item === 'string' ? { name: item, muscle: '' } : item);
    }
  }catch(e){}
  return [];
}
function saveExerciseDict(list){ localStorage.setItem(K_EXERCISE_DICT, JSON.stringify(list)); }

// Names the user has removed from the autocomplete dropdown. A name can also
// reach suggestions through saved workouts (history), which are real data and
// must not be deleted just because a name was a typo — so removal also hides
// the name here. Typing/saving that name again brings it back.
const K_HIDDEN_EXERCISES = 'gymlog_hidden_exercises';
function loadHiddenExercises(){ try{ const r = localStorage.getItem(K_HIDDEN_EXERCISES); if(r) return JSON.parse(r); }catch(e){} return []; }
function saveHiddenExercises(list){ localStorage.setItem(K_HIDDEN_EXERCISES, JSON.stringify(list)); }
function uid(){ return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : (Date.now().toString(36) + Math.random().toString(36).slice(2,10)); }
function getWeightUnit(){ return localStorage.getItem(K_WEIGHT_UNIT) || 'kg'; }
function getDisplayName(){ return (localStorage.getItem(K_DISPLAY_NAME) || '').trim(); }

// ---------- Per-account local data isolation ----------
// history/current/pendingDeletes/displayName all belong to whichever
// identity is currently active — a specific Google account's email, or
// LOCAL_IDENTITY when signed out. Switching identities archives the
// outgoing one's data under its own key and loads the incoming one's, so
// two accounts' workouts can never sit in the active slot together, even
// transiently. Weight unit and the exercise-name dictionary stay device-
// level (not per-account) — deliberately: they're low-stakes UI/autocomplete
// convenience, not personal workout data.
function getActiveIdentity(){ return localStorage.getItem(K_ACTIVE_IDENTITY) || LOCAL_IDENTITY; }

function archiveActiveIdentityData(identity){
  const blob = { history, current, pendingDeletes: loadPendingDeletes(), displayName: getDisplayName(),
    bodyweightLog, deletedIds: loadList(K_DELETED_IDS), bwDeleted: loadList(K_BW_DELETED),
    restNotes, sickDays, restNotesDeleted: loadList(K_REST_NOTES_DELETED) };
  localStorage.setItem(identityBackupKey(identity), JSON.stringify(blob));
}

function loadIdentityBackup(identity){
  try{
    const raw = localStorage.getItem(identityBackupKey(identity));
    if(raw) return JSON.parse(raw);
  }catch(e){}
  return null;
}

// IDs (falling back to a bare id) an entry is known under — same fallback
// used everywhere else duplicate-workout detection happens.
function entryIds(entry){
  return (entry.mergedIds && entry.mergedIds.length) ? entry.mergedIds : [entry.id];
}

// Archives whatever's currently active under the outgoing identity, then
// loads the incoming identity's own data. Returns true only when a real
// switch happened, so callers can decide whether to also fetch fresh data
// from that account's Sheet.
//
// Special case: switching FROM local-only (LOCAL_IDENTITY) TO a real
// account does NOT archive-and-replace — local-only data is "unclaimed"
// and merges into whichever account you next sign into, exactly like the
// existing "log workouts locally, then sign in for the first time and
// they sync up" flow already worked before per-account isolation existed.
// It merges (rather than fully replacing) even if that account has been
// used on this device before, so nothing freshly logged locally is ever
// silently dropped by signing in.
function switchActiveIdentity(newIdentity){
  const oldIdentity = getActiveIdentity();
  if(oldIdentity === newIdentity) return false;

  if(oldIdentity === LOCAL_IDENTITY){
    const backup = loadIdentityBackup(newIdentity);
    if(backup){
      const known = new Set();
      (backup.history || []).forEach(h => entryIds(h).forEach(id => known.add(id)));
      const unclaimed = history.filter(h => !entryIds(h).some(id => known.has(id)));
      history = (backup.history || []).concat(unclaimed);
      savePendingDeletes(loadPendingDeletes().concat(backup.pendingDeletes || []));
      if(!getDisplayName() && backup.displayName) localStorage.setItem(K_DISPLAY_NAME, backup.displayName);
      const haveDates = new Set(bodyweightLog.map(e => dateKey(new Date(e.date))));
      bodyweightLog = bodyweightLog.concat((backup.bodyweightLog || []).filter(e => !haveDates.has(dateKey(new Date(e.date)))));
      saveList(K_DELETED_IDS, loadList(K_DELETED_IDS).concat(backup.deletedIds || []));
      saveList(K_BW_DELETED, loadList(K_BW_DELETED).concat(backup.bwDeleted || []));
      restNotes = { ...(backup.restNotes || {}), ...restNotes };
      sickDays = { ...(backup.sickDays || {}), ...sickDays };
      saveList(K_REST_NOTES_DELETED, loadList(K_REST_NOTES_DELETED).concat(backup.restNotesDeleted || []));
      // current (the in-progress draft) deliberately keeps whatever's
      // active locally right now rather than being overwritten by a
      // possibly-stale draft from that account's last session elsewhere.
    }
    // No backup at all: this account has never been used on this device —
    // the local-only history already active simply becomes its history.
  } else {
    archiveActiveIdentityData(oldIdentity);
    const backup = loadIdentityBackup(newIdentity);
    history = (backup && backup.history) || [];
    current = (backup && backup.current) || { exercises: [] };
    savePendingDeletes((backup && backup.pendingDeletes) || []);
    localStorage.setItem(K_DISPLAY_NAME, (backup && backup.displayName) || '');
    bodyweightLog = (backup && backup.bodyweightLog) || [];
    saveList(K_DELETED_IDS, (backup && backup.deletedIds) || []);
    saveList(K_BW_DELETED, (backup && backup.bwDeleted) || []);
    restNotes = (backup && backup.restNotes) || {};
    sickDays = (backup && backup.sickDays) || {};
    saveList(K_REST_NOTES_DELETED, (backup && backup.restNotesDeleted) || []);
  }

  saveBodyweightLog();
  saveRestNotes();
  saveHistory();
  saveCurrent();
  localStorage.setItem(K_ACTIVE_IDENTITY, newIdentity);
  return true;
}

// Strip any HTML-ish characters from free-text before it goes into the sheet or DOM.
function sanitizeText(str){ return String(str == null ? '' : str).replace(/[<>]/g, '').slice(0, 200); }

// ---------- Notes (always optional) ----------
// One per exercise (`exercise.note`) and one for the whole day (`entry.note`).
// Only ever rendered with textContent, so any character is safe to keep.
const EXERCISE_NOTE_MAX = 500;
const DAY_NOTE_MAX = 2000;
function cleanNote(text, max = EXERCISE_NOTE_MAX){ return String(text == null ? '' : text).replace(/\r/g, '').trim().slice(0, max); }
// Combines two notes without repeating one that is already there.
function joinNotes(a, b){
  if(!b) return a || '';
  if(!a) return b;
  return ('\n' + a + '\n').includes('\n' + b + '\n') ? a : a + '\n' + b;
}
// A note on an exercise with no logged sets would be dropped along with it,
// so it moves to the day's note instead.
function orphanNotes(exercises){
  return exercises
    .filter(ex => cleanNote(ex.note) && !ex.sets.some(s => s.reps !== '' || s.weight !== ''))
    .map(ex => `${(ex.name || '').trim() || 'Exercise'}: ${cleanNote(ex.note)}`)
    .join('\n');
}
const openNoteFields = new WeakSet(); // opened but still empty — stays open across re-renders
// A quiet "+ Add note" link that turns into a text box only when wanted.
function createNoteField(target, { addLabel, placeholder, max, onInput }){
  const wrap = document.createElement('div');
  wrap.className = 'note-field';
  function showInput(){
    const input = document.createElement('textarea');
    input.className = 'note-input';
    input.rows = 2; input.maxLength = max;
    input.placeholder = placeholder;
    input.setAttribute('aria-label', placeholder);
    input.value = target.note || '';
    input.addEventListener('input', () => { target.note = input.value; onInput(); });
    wrap.innerHTML = '';
    wrap.appendChild(input);
    return input;
  }
  if(target.note || openNoteFields.has(target)){ showInput(); return wrap; }
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'note-add-btn'; btn.textContent = addLabel;
  btn.addEventListener('click', () => { openNoteFields.add(target); showInput().focus(); });
  wrap.appendChild(btn);
  return wrap;
}
function noteBlock(text, label){
  const el = document.createElement('div');
  el.className = 'note-text';
  el.textContent = (label ? label + ': ' : '') + text;
  return el;
}

// ---------- Rest day notes ----------
function dayHasWorkout(key){ return history.some(h => h.exercises.length && dateKey(new Date(h.date)) === key); }
// With no note and no sick mark the day is removed; removals are remembered so
// a sync can't bring the old values back from the Sheet.
function setRestDay(key, text, sick){
  const note = cleanNote(text, DAY_NOTE_MAX);
  if(!note && !sick && !restNotes[key] && !sickDays[key]) return;
  const deleted = loadList(K_REST_NOTES_DELETED).filter(k => k !== key);
  if(note) restNotes[key] = note; else delete restNotes[key];
  if(sick) sickDays[key] = true; else delete sickDays[key];
  if(!note && !sick) deleted.push(key);
  saveList(K_REST_NOTES_DELETED, deleted);
  saveRestNotes();
}
function setRestNote(key, text){ setRestDay(key, text, !!sickDays[key]); }
// If a "rest day" turns out to have a workout after all, its note becomes that
// workout's day note, so a day only ever has one. The sick mark is dropped:
// it only describes rest days.
function foldRestNotes(){
  let folded = 0;
  restDayKeys().forEach(key => {
    const entry = history.find(h => h.exercises.length && dateKey(new Date(h.date)) === key);
    if(!entry) return;
    const joined = joinNotes(entry.note, restNotes[key]);
    if(joined !== (entry.note || '')){ entry.note = joined; markDirty(entry); saveHistory(); }
    setRestDay(key, '', false);
    folded++;
  });
  return folded;
}
function afterRestNoteChange(){
  foldRestNotes();
  renderHistory();
  renderCalendar();
  if(userEmail) syncAll(false);
}
function createNoteTextarea(value, onInput){
  const input = document.createElement('textarea');
  input.className = 'note-input';
  input.rows = 3; input.maxLength = DAY_NOTE_MAX;
  input.placeholder = 'e.g. sick, travelling, resting a sore shoulder';
  input.setAttribute('aria-label', 'Rest day note');
  input.value = value;
  if(onInput) input.addEventListener('input', () => onInput(input.value));
  return input;
}
function actionRow(primaryLabel, onPrimary, onCancel){
  const row = document.createElement('div');
  row.className = 'edit-actions';
  const save = document.createElement('button'); save.className = 'btn-primary'; save.textContent = primaryLabel;
  const cancel = document.createElement('button'); cancel.className = 'btn-ghost'; cancel.textContent = 'Cancel';
  save.addEventListener('click', onPrimary);
  cancel.addEventListener('click', onCancel);
  row.appendChild(save); row.appendChild(cancel);
  return row;
}
// Shown under a rest day in the Calendar: read the note, or add / change it.
function createRestNoteSection(key){
  const wrap = document.createElement('div');
  function view(){
    wrap.innerHTML = '';
    const sick = !!sickDays[key];
    const sickBtn = document.createElement('button');
    sickBtn.type = 'button';
    sickBtn.className = 'sick-toggle' + (sick ? ' on' : '');
    sickBtn.setAttribute('aria-pressed', String(sick));
    sickBtn.textContent = sick ? '🤒 Sick day ✓ · tap to remove' : '🤒 Mark as sick day';
    sickBtn.addEventListener('click', () => {
      setRestDay(key, restNotes[key] || '', !sick);
      afterRestNoteChange();
      showDayDetail(key); // heading line and button both change
    });
    wrap.appendChild(sickBtn);
    if(restNotes[key]) wrap.appendChild(noteBlock(restNotes[key], 'Note'));
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'note-add-btn';
    btn.textContent = restNotes[key] ? 'Edit note' : '+ Add note';
    btn.addEventListener('click', edit);
    wrap.appendChild(btn);
  }
  function edit(){
    wrap.innerHTML = '';
    const input = createNoteTextarea(restNotes[key] || '');
    wrap.appendChild(input);
    wrap.appendChild(actionRow('Save Note', () => { setRestNote(key, input.value); afterRestNoteChange(); view(); }, view));
    input.focus();
  }
  view();
  return wrap;
}
// "Save Workout" with only a note and nothing logged today.
async function saveDraftAsRestNote(){
  const ok = await confirmDialog({
    title: 'Save as a rest day note?',
    message: "No sets are logged today, so this is saved as a rest day note. It won't count as a workout.",
    confirmLabel: 'Save note', cancelLabel: 'Not yet', danger: false
  });
  if(!ok) return;
  const note = buildDayNote();
  if(!note) return;
  const key = dateKey(new Date());
  setRestNote(key, joinNotes(restNotes[key], note));
  delete current.note;
  current.exercises.forEach(ex => delete ex.note);
  openNoteFields.delete(current);
  saveCurrent(); renderExercises();
  dayNoteSlot.appendChild(noteBlock("Saved as today's rest day note. You'll find it in History and the Calendar."));
  afterRestNoteChange();
}

// ---------- Timer ----------
const timerDisplay = document.getElementById('timerDisplay');
const timerToggleBtn = document.getElementById('timerToggleBtn');
const timerSaveBtn = document.getElementById('timerSaveBtn');
const timerResetBtn = document.getElementById('timerResetBtn');
const timerNote = document.getElementById('timerNote');

function fmt(ms){
  const total = Math.floor(ms/1000);
  const h = String(Math.floor(total/3600)).padStart(2,'0');
  const m = String(Math.floor((total%3600)/60)).padStart(2,'0');
  const s = String(total%60).padStart(2,'0');
  return h+':'+m+':'+s;
}
function parseDurationToMs(str){
  const m = /^(\d+):(\d{2}):(\d{2})$/.exec((str || '').trim());
  if(!m) return 0;
  return ((parseInt(m[1],10)*3600) + (parseInt(m[2],10)*60) + parseInt(m[3],10)) * 1000;
}
// Inverse of fmtShort's mm:ss — returns null (not 0) when there's nothing
// to parse, so callers can tell "no timing data" apart from "zero seconds".
function parseShortToMs(str){
  const m = /^(\d+):(\d{2})$/.exec((str || '').trim());
  if(!m) return null;
  return (parseInt(m[1], 10) * 60 + parseInt(m[2], 10)) * 1000;
}
function currentElapsed(){
  if(timer.running && timer.startedAt) return timer.elapsedMs + (Date.now() - timer.startedAt);
  return timer.elapsedMs;
}
function renderTimer(){
  timerDisplay.textContent = fmt(currentElapsed());
  timerDisplay.classList.toggle('running', timer.running);
  timerToggleBtn.textContent = timer.running ? 'Stop' : 'Start';
  timerToggleBtn.className = timer.running ? 'btn-stop' : 'btn-primary';
  const showNote = !!(timer.running && timer.auto);
  timerNote.style.display = showNote ? 'block' : 'none';
  if(showNote) timerNote.textContent = 'Started automatically when you logged your first set — it stops and saves when you save the workout.';
}
timerToggleBtn.addEventListener('click', () => {
  if(timer.running){
    timer.elapsedMs = currentElapsed(); timer.running = false; timer.startedAt = null;
  } else {
    timer.running = true; timer.startedAt = Date.now();
  }
  timer.auto = false; // any manual press means the user is driving it
  saveTimer(); renderTimer();
});
timerResetBtn.addEventListener('click', () => {
  timer = { running:false, elapsedMs:0, startedAt:null };
  saveTimer(); renderTimer();
});

// Independent of Save Workout: stops the clock, commits whatever time has
// accumulated to today's single history record (creating it if this is the
// first thing saved today), and resets to 00:00:00 — entirely separate from
// whether any exercises have been logged yet.
timerSaveBtn.addEventListener('click', () => {
  const elapsed = currentElapsed();
  if(elapsed <= 0){ alert('Start the timer before saving time.'); return; }

  timer = { running:false, elapsedMs:0, startedAt:null };
  saveTimer(); renderTimer();

  commitToTodayEntry([], elapsed);

  renderHistory();
  renderCalendar();
  renderProgress();
  renderAttendance();
  refreshSyncBadge();
});

setInterval(() => { if(timer.running) renderTimer(); }, 1000);
renderTimer();

// ---------- Exercise dictionary ----------
// A standalone, persistent list of {name, muscle} — separate from history,
// so a name (and its muscle group, once set) is remembered the moment you
// type it, not only after the whole workout gets saved. Most-recently-used
// name sits at the front; matching is case-insensitive so "Bench Press" and
// "bench press" collapse into one remembered entry (keeping whichever
// casing you used last).
const MUSCLE_GROUPS = ['Chest', 'Back', 'Biceps', 'Triceps', 'Forearms', 'Shoulders', 'Legs', 'Abs'];
const MUSCLE_ABBR = { Chest:'C', Back:'B', Biceps:'Bi', Triceps:'Tri', Forearms:'F', Shoulders:'S', Legs:'L', Abs:'A' };

// rememberExercise(name, muscle, bodyweight) — muscle/bodyweight are both
// optional; when omitted, whatever's already remembered for this name is
// kept as-is rather than being cleared.
function rememberExercise(name, muscle, bodyweight){
  const trimmed = sanitizeText(name).trim();
  if(!trimmed) return;
  const key = trimmed.toLowerCase();
  const hidden = loadHiddenExercises();
  if(hidden.includes(key)) saveHiddenExercises(hidden.filter(k => k !== key)); // used again on purpose -> back in suggestions
  const existing = exerciseDict.find(e => e.name.toLowerCase() === key);
  const finalMuscle = (muscle !== undefined && muscle !== '') ? muscle : (existing ? existing.muscle : '');
  const finalBodyweight = (bodyweight !== undefined) ? !!bodyweight : (existing ? !!existing.bodyweight : false);
  exerciseDict = exerciseDict.filter(e => e.name.toLowerCase() !== key);
  exerciseDict.unshift({ name: trimmed, muscle: finalMuscle, bodyweight: finalBodyweight });
  if(exerciseDict.length > 300) exerciseDict.length = 300;
  saveExerciseDict(exerciseDict);
}

// Removes a name from the saved-exercise list and from autocomplete. Logged
// workouts and Progress are untouched — only the suggestion goes away.
function removeSavedExercise(name){
  const key = name.trim().toLowerCase();
  exerciseDict = exerciseDict.filter(e => e.name.toLowerCase() !== key);
  saveExerciseDict(exerciseDict);
  const hidden = loadHiddenExercises();
  if(!hidden.includes(key)) saveHiddenExercises(hidden.concat(key));
}
function getAutocompleteSuggestions(){
  const hidden = new Set(loadHiddenExercises());
  return getExerciseSuggestions().filter(n => !hidden.has(n.toLowerCase()));
}

function getMuscleForExercise(name){
  const key = name.trim().toLowerCase();
  const found = exerciseDict.find(e => e.name.toLowerCase() === key);
  return found ? found.muscle : '';
}

function getBodyweightForExercise(name){
  const key = name.trim().toLowerCase();
  const found = exerciseDict.find(e => e.name.toLowerCase() === key);
  return found ? !!found.bodyweight : false;
}

// Dictionary entries first (most-recent-first), then anything already in
// history that somehow isn't in the dictionary yet (e.g. workouts restored
// from the Sheet before this feature existed) — so nothing already logged
// is ever missing from suggestions.
function getExerciseSuggestions(){
  const seen = new Map();
  let order = 0;
  exerciseDict.forEach(e => {
    const key = e.name.toLowerCase();
    if(!seen.has(key)) seen.set(key, { name: e.name, order: order++ });
  });
  history.forEach(entry => {
    entry.exercises.forEach(ex => {
      const key = ex.name.trim().toLowerCase();
      if(!key || seen.has(key)) return;
      seen.set(key, { name: ex.name.trim(), order: order++ });
    });
  });
  return [...seen.values()].sort((a, b) => a.order - b.order).map(v => v.name);
}

// history is stored newest-first, so the first exercise-name match found is
// automatically the most recent occurrence.
function getLastPerformance(exerciseName){
  const key = exerciseName.trim().toLowerCase();
  if(!key) return null;
  for(const entry of history){
    // A day can hold the same exercise more than once (two saves) — show them all.
    const matches = entry.exercises.filter(ex => ex.name.trim().toLowerCase() === key);
    if(matches.length) return { date: entry.date, sets: matches.flatMap(m => m.sets) };
  }
  return null;
}

function formatSetsInline(sets){
  return sets.map(s => `${s.weight === '' ? '-' : s.weight}×${s.reps === '' ? '-' : s.reps}`).join(', ');
}

// One line of read-only set detail, e.g. "Set 1:  12 reps  ×  60 kg" — with
// any drop-set continuations appended as "  ⤵ 8×50 kg  ⤵ 5×40 kg". Weight
// carries whichever unit is currently selected (kg/lb); a blank weight (a
// bodyweight set with nothing added) stays a plain "-", no unit.
function formatSetLine(set, idx){
  const unit = getWeightUnit();
  const withUnit = (w) => w === '' ? '-' : `${w} ${unit}`;
  let text = `Set ${idx+1}:  ${set.reps === '' ? '-' : set.reps} reps  ×  ${withUnit(set.weight)}`;
  if(set.drops && set.drops.length){
    text += set.drops.map(d => `  ⤵ ${d.reps === '' ? '-' : d.reps}×${withUnit(d.weight)}`).join('');
  }
  return text;
}

// Shared read-only exercise block for History and the Calendar day-detail
// view: name, muscle tag, bodyweight tag (if set), each set line (with any
// drop stages), and a timing summary line (if the set timer was used).
// `classes` supplies each view's own CSS class names so the two call sites
// keep rendering visually identical to before for data with none of the
// new fields.
function renderExerciseBlock(ex, classes){
  const block = document.createElement('div');
  block.className = classes.block;
  const title = document.createElement('div');
  title.className = classes.name; title.textContent = ex.name;
  if(ex.muscle){
    const tag = document.createElement('span');
    tag.className = 'muscle-tag'; tag.textContent = ex.muscle;
    title.appendChild(tag);
  }
  if(ex.bodyweight){
    const bwTag = document.createElement('span');
    bwTag.className = 'muscle-tag bodyweight-tag'; bwTag.textContent = 'Bodyweight';
    title.appendChild(bwTag);
  }
  block.appendChild(title);
  ex.sets.forEach((s, i) => {
    const line = document.createElement('div');
    line.className = classes.line;
    line.textContent = formatSetLine(s, i);
    block.appendChild(line);
  });
  const timing = exerciseTimingSummary(ex);
  if(timing){
    const summary = document.createElement('div');
    summary.className = classes.line + ' exercise-timing-summary';
    summary.textContent = `Set time: ${fmtShort(timing.setTimeMs)} · Rest time: ${fmtShort(timing.restTimeMs)}`;
    block.appendChild(summary);
  }
  if(ex.note) block.appendChild(noteBlock(ex.note, 'Note'));
  return block;
}

// In-app confirmation dialog (instead of the browser's own confirm() popup,
// which looks like it belongs to the browser, not the app). Resolves true on
// the confirm button, false on Cancel / Escape / tapping outside.
const confirmOverlay = document.getElementById('confirmOverlay');
const confirmTitle = document.getElementById('confirmTitle');
const confirmMessage = document.getElementById('confirmMessage');
const confirmOkBtn = document.getElementById('confirmOkBtn');
const confirmCancelBtn = document.getElementById('confirmCancelBtn');
let confirmResolve = null;
function closeConfirm(result){
  confirmOverlay.classList.remove('open');
  const resolve = confirmResolve; confirmResolve = null;
  if(resolve) resolve(result);
}
function confirmDialog({ title, message, confirmLabel = 'Remove', cancelLabel = 'Cancel', danger = true }){
  if(confirmResolve) closeConfirm(false);
  confirmTitle.textContent = title;
  confirmMessage.textContent = message;
  confirmOkBtn.textContent = confirmLabel;
  confirmOkBtn.className = danger ? 'confirm-danger' : 'btn-stop';
  confirmCancelBtn.textContent = cancelLabel;
  confirmOverlay.classList.add('open');
  confirmCancelBtn.focus(); // the safe choice is the default one
  return new Promise(resolve => { confirmResolve = resolve; });
}
confirmOkBtn.addEventListener('click', () => closeConfirm(true));
confirmCancelBtn.addEventListener('click', () => closeConfirm(false));
confirmOverlay.addEventListener('click', (e) => { if(e.target === confirmOverlay) closeConfirm(false); });
document.addEventListener('keydown', (e) => { if(e.key === 'Escape' && confirmOverlay.classList.contains('open')) closeConfirm(false); });

// Wraps a text input with a lightweight, mobile-reliable suggestion dropdown.
// Uses pointerdown (not click) with preventDefault so tapping a suggestion
// never fires the input's blur first — datalist's native behavior is too
// inconsistent on iOS Safari to rely on for this.
function attachExerciseAutocomplete(input, onSelect){
  const wrap = document.createElement('div');
  wrap.className = 'autocomplete-wrap';
  input.parentNode.insertBefore(wrap, input);
  wrap.appendChild(input);

  const list = document.createElement('div');
  list.className = 'autocomplete-list';
  wrap.appendChild(list);

  // Scrolling and selecting share the same touches: selecting only happens on
  // a real tap (click), never on the initial touch, so dragging the list to
  // scroll can't pick an item by accident. Pressing inside the list is kept
  // from stealing focus from the input so the list doesn't close mid-scroll.
  let interacting = false;
  list.addEventListener('pointerdown', (e) => { interacting = true; e.preventDefault(); });
  const endInteract = () => setTimeout(() => { interacting = false; }, 300);
  list.addEventListener('pointerup', endInteract);
  list.addEventListener('pointercancel', endInteract);

  function renderSuggestions(){
    const q = input.value.trim().toLowerCase();
    const all = getAutocompleteSuggestions();
    const matches = q ? all.filter(n => n.toLowerCase().includes(q) && n.toLowerCase() !== q) : all;
    list.innerHTML = '';
    if(matches.length === 0){ list.classList.remove('open'); return; }
    matches.forEach(name => {
      const item = document.createElement('div');
      item.className = 'autocomplete-item';

      const label = document.createElement('span');
      label.className = 'autocomplete-name';
      label.textContent = name;
      label.addEventListener('click', () => {
        input.value = name;
        onSelect(name);
        list.classList.remove('open');
      });

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'autocomplete-del';
      del.textContent = '✕';
      del.setAttribute('aria-label', 'Remove ' + name + ' from saved exercises');
      del.addEventListener('click', async (e) => {
        e.stopPropagation();
        const ok = await confirmDialog({
          title: 'Remove exercise?',
          message: '"' + name + '" will stop being suggested. Your logged workouts are not affected.',
          confirmLabel: 'Remove'
        });
        if(ok) removeSavedExercise(name);
        input.focus();        // back to typing; focusing re-opens the (updated) list
        renderSuggestions();
      });

      item.appendChild(label); item.appendChild(del);
      list.appendChild(item);
    });
    list.classList.add('open');
  }

  input.addEventListener('focus', renderSuggestions);
  input.addEventListener('input', renderSuggestions);
  input.addEventListener('blur', () => { setTimeout(() => { if(!interacting) list.classList.remove('open'); }, 150); });
}

// Tapping anywhere outside an open suggestions list closes it (one listener
// for every list, since the exercise cards are rebuilt on each render).
document.addEventListener('pointerdown', (e) => {
  document.querySelectorAll('.autocomplete-list.open').forEach(l => {
    if(!l.parentElement.contains(e.target)) l.classList.remove('open');
  });
});

function createMuscleSelect(currentValue, onChange){
  const select = document.createElement('select');
  select.className = 'exercise-muscle';
  const blankOpt = document.createElement('option');
  blankOpt.value = ''; blankOpt.textContent = 'Muscle group';
  select.appendChild(blankOpt);
  MUSCLE_GROUPS.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m; opt.textContent = m;
    select.appendChild(opt);
  });
  select.value = currentValue || '';
  select.addEventListener('change', e => onChange(e.target.value));
  return select;
}

// ---------- Workout logging ----------
const exerciseList = document.getElementById('exerciseList');
const addExerciseBtn = document.getElementById('addExerciseBtn');
const saveWorkoutBtn = document.getElementById('saveWorkoutBtn');
const todayLoadSummary = document.getElementById('todayLoadSummary');
const dayNoteSlot = document.getElementById('dayNoteSlot');

// Today's running load — the same reps×weight-summed-across-sets math as
// Weekly/Monthly/Yearly Attendance, just scoped to today: whatever's
// already saved to today's history entry (if you saved earlier and came
// back to log more) plus whatever's currently in the unsaved exercise
// list below. Updates live as you add sets, same as everything else
// renderExercises() keeps in sync.
function renderTodayLoadSummary(){
  const todayKey = dateKey(new Date());
  const existing = history.find(h => dateKey(new Date(h.date)) === todayKey);
  const savedLoad = existing ? totalLoadForEntry(existing) : 0;
  const draftLoad = current.exercises.reduce((sum, ex) => sum + computeSetVolume(ex.sets, ex.bodyweight), 0);
  const total = savedLoad + draftLoad;
  if(total <= 0){ todayLoadSummary.textContent = ''; return; }
  todayLoadSummary.innerHTML = `Today's load: <span class="today-load-value">${formatCompactLoad(total)} ${getWeightUnit()}</span>`;
}

function addExercise(focus){
  const ex = { id: uid(), name:'', muscle:'', sets:[newSet()] };
  current.exercises.push(ex);
  saveCurrent();
  renderExercises(focus ? ex.id : null);
}
function addSet(exId){
  const ex = current.exercises.find(e => e.id === exId);
  ex.sets.push(newSet());
  saveCurrent(); renderExercises();
}
function removeSet(exId, idx){
  const ex = current.exercises.find(e => e.id === exId);
  ex.sets.splice(idx,1);
  if(ex.sets.length === 0) ex.sets.push(newSet());
  saveCurrent(); renderExercises();
  cancelAutoStopwatchIfNothingLogged();
}

// ---------- Drop sets ----------
// A drop set continues a set at a reduced weight without resting — each
// continuation is its own {reps, weight} stage appended to set.drops. A
// plain set (no drops array, or an empty one) behaves exactly as before
// everywhere volume is computed or the set is displayed.
function addDropStage(set){
  if(!set.drops) set.drops = [];
  set.drops.push({ reps:'', weight:'' });
}
function removeDropStage(set, dropIdx){
  set.drops.splice(dropIdx, 1);
  if(set.drops.length === 0) delete set.drops;
}

// ---------- Per-set timer ----------
// Fully independent of the overall session stopwatch above: tracks how
// long each individual set took, and how long the rest was before it.
// setDurationMs accumulates across start/stop cycles for that set (same
// pattern as the session timer's elapsedMs); restBeforeMs is captured once,
// the moment a set is first started, as the time since the previous set in
// the same exercise was stopped — never recomputed on a later resume of
// the same set.
function fmtShort(ms){
  const total = Math.floor(ms / 1000);
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return m + ':' + s;
}
function setElapsed(set){
  if(set.timerRunning && set.timerStartedAt) return (set.setDurationMs || 0) + (Date.now() - set.timerStartedAt);
  return set.setDurationMs || 0;
}

// The set immediately before this one in workout order — the previous set
// in the same exercise, or (for an exercise's first set) the last set of
// the nearest earlier exercise that has any sets. This is what lets rest
// be tracked continuously across an exercise change, not just within one.
function prevSetInWorkout(exercises, exIdx, idx){
  const ex = exercises[exIdx];
  if(idx > 0) return ex.sets[idx - 1];
  for(let i = exIdx - 1; i >= 0; i--){
    const otherSets = exercises[i].sets;
    if(otherSets.length) return otherSets[otherSets.length - 1];
  }
  return null;
}

function startSetTimer(exercises, exIdx, idx){
  // Only one set can ever be running at a time — force-stop anything else
  // first so state never becomes ambiguous about which set is "current."
  exercises.forEach((otherEx, oExIdx) => otherEx.sets.forEach((otherSet, oIdx) => {
    if(otherSet.timerRunning && !(oExIdx === exIdx && oIdx === idx)) stopSetTimer(exercises, oExIdx, oIdx);
  }));
  const set = exercises[exIdx].sets[idx];
  // The first Start press is the true start of the set — it ends the rest
  // before it, overriding the moment the row was added. (Rest itself is
  // derived, see autoRestMs, never captured here.)
  if(!set.startedAt) set.startedAt = Date.now();
  set.timerRunning = true;
  set.timerStartedAt = Date.now();
}
function stopSetTimer(exercises, exIdx, idx){
  const set = exercises[exIdx].sets[idx];
  if(!set.timerRunning || !set.timerStartedAt) return;
  set.setDurationMs = (set.setDurationMs || 0) + (Date.now() - set.timerStartedAt);
  set.endedAt = Date.now();
  set.timerRunning = false;
  set.timerStartedAt = null;
}

// ---- Automatic rest (and optional automatic set time) ----------------------
// Rest is always timed, with no button to press: a set is "done" the moment
// its reps are written down (loggedAt — or the moment its manual timer was
// stopped), and the rest ends when the next set or exercise is added
// (addedAt — or the moment its manual timer was started). Set time is the
// mirror image: from that start to the reps being written. Both are
// derived from those timestamps rather than stored, so removing or editing
// sets can never leave a stale number behind.
//
// Sanity caps: a rest longer than an hour, or an automatic set longer than
// five minutes, almost certainly means a row was added early / the phone
// was put down — those are dropped rather than recorded as nonsense. The
// first set of a workout never gets an automatic set time (its row may have
// been sitting there long before the set was actually done); manual Start
// Set still works for it.
const MAX_REST_MS = 60 * 60 * 1000;
const MAX_AUTO_SET_MS = 5 * 60 * 1000;

function newSet(){ return { reps:'', weight:'', addedAt: Date.now() }; }

function setStartMoment(set){ return set.startedAt || set.addedAt || null; }
function setEndMoment(set){
  if(set.timerRunning) return null;
  if(set.endedAt != null) return set.endedAt;
  return set.loggedAt || null;
}

function autoRestMs(exercises, exIdx, idx){
  const set = exercises[exIdx].sets[idx];
  const prev = prevSetInWorkout(exercises, exIdx, idx);
  if(!prev) return null;
  const end = setEndMoment(prev), start = setStartMoment(set);
  if(end == null || start == null) return null;
  const d = start - end;
  return d > 0 && d <= MAX_REST_MS ? d : null;
}
function autoSetMs(exercises, exIdx, idx){
  const set = exercises[exIdx].sets[idx];
  if(set.skipAutoTime || set.setDurationMs || set.timerRunning) return null;
  if(!prevSetInWorkout(exercises, exIdx, idx)) return null;
  const start = setStartMoment(set), end = set.loggedAt;
  if(start == null || end == null) return null;
  const d = end - start;
  return d > 0 && d <= MAX_AUTO_SET_MS ? d : null;
}
// Older drafts (saved before this existed) only have a stored restBeforeMs.
function effectiveRestMs(exercises, exIdx, idx){
  const auto = autoRestMs(exercises, exIdx, idx);
  if(auto != null) return auto;
  const stored = exercises[exIdx].sets[idx].restBeforeMs;
  return stored != null ? stored : null;
}

function isLastSetInWorkout(exercises, exIdx, idx){
  return exIdx === exercises.length - 1 && idx === exercises[exIdx].sets.length - 1;
}

// Called whenever the reps/weight of a set in Today's Workout is edited.
// Stamps the moment the set was written down (re-stamped on each edit while
// it's still the newest set, so typing reps then weight counts as one
// finish), un-stamps it if the reps are cleared, and starts the stopwatch
// the first time any set gets logged.
function noteSetEdited(exercises, exIdx, idx){
  const set = exercises[exIdx].sets[idx];
  if(set.reps === ''){ delete set.loggedAt; updateRestBanner(); return; }
  const anyOtherLogged = exercises.some((ex, i) => ex.sets.some((x, j) => !(i === exIdx && j === idx) && x.reps !== ''));
  if(!set.loggedAt || isLastSetInWorkout(exercises, exIdx, idx)) set.loggedAt = Date.now();
  if(!anyOtherLogged) autoStartStopwatch();
  updateRestBanner();
}

// In case you forgot to press Start: the first logged set starts the
// session stopwatch — but only if it's sitting untouched at 00:00:00, so a
// stopwatch you've deliberately started, paused or reset is left alone.
function autoStartStopwatch(){
  if(timer.running || timer.elapsedMs > 0) return;
  timer.running = true; timer.startedAt = Date.now(); timer.auto = true;
  saveTimer(); renderTimer();
}

// Resting = the newest set in the workout has been written down and nothing
// has been added after it yet. Returns when that rest began.
function findRestingTarget(exercises){
  const flat = [];
  exercises.forEach((ex, exIdx) => ex.sets.forEach((set, idx) => flat.push({ exIdx, idx, set })));
  if(!flat.length || flat.some(f => f.set.timerRunning)) return null;
  const last = flat[flat.length - 1];
  const end = setEndMoment(last.set);
  if(end == null || Date.now() - end > MAX_REST_MS) return null;
  return { exIdx: last.exIdx, idx: last.idx, since: end };
}

// The one previously-timed-and-stopped set (if any) that's still allowed to
// show a "Resume" button — the single most recently ended one, and only
// when nothing else is currently running. Every other already-timed set is
// finished business: it shows its finalized time as plain read-only text,
// with no button, so it can never be accidentally resumed after you've
// moved on to a later set or exercise.
function findResumableTarget(exercises){
  const flat = [];
  exercises.forEach((ex, exIdx) => ex.sets.forEach((set, idx) => flat.push({ exIdx, idx, set })));
  if(flat.some(f => f.set.timerRunning)) return null;
  let best = null;
  flat.forEach(f => {
    if(f.set.setDurationMs && f.set.endedAt != null && (!best || f.set.endedAt > best.set.endedAt)) best = f;
  });
  return best ? { exIdx: best.exIdx, idx: best.idx } : null;
}
// Only meaningful once at least one set has timing data — an exercise
// nobody used the timer on returns null so callers can skip the summary
// line entirely rather than show "0:00 · 0:00".
function exerciseTimingSummary(ex){
  let setTimeMs = 0, restTimeMs = 0, any = false;
  ex.sets.forEach(s => {
    if(s.setDurationMs){ setTimeMs += s.setDurationMs; any = true; }
    if(s.restBeforeMs){ restTimeMs += s.restBeforeMs; any = true; }
  });
  return any ? { setTimeMs, restTimeMs } : null;
}
// Same summary for the unsaved draft, using the derived (automatic) values.
function draftTimingSummary(exercises, exIdx){
  let setTimeMs = 0, restTimeMs = 0, any = false;
  exercises[exIdx].sets.forEach((s, idx) => {
    const sm = s.setDurationMs || autoSetMs(exercises, exIdx, idx) || 0;
    const rm = effectiveRestMs(exercises, exIdx, idx) || 0;
    if(sm){ setTimeMs += sm; any = true; }
    if(rm){ restTimeMs += rm; any = true; }
  });
  return any ? { setTimeMs, restTimeMs } : null;
}

// What Save Workout will actually store: every set with reps/weight, with
// the automatic rest / set time written in. Built on a copy — the draft
// itself is never changed, so backing out of the review leaves it exactly
// as it was.
function buildDraftForSave(){
  const src = current.exercises;
  return src.map((ex, exIdx) => ({
    name: sanitizeText(ex.name || 'Unnamed exercise').trim() || 'Unnamed exercise',
    muscle: ex.muscle || '',
    bodyweight: !!ex.bodyweight,
    ...(cleanNote(ex.note) ? { note: cleanNote(ex.note) } : {}),
    sets: ex.sets
      .map((s, idx) => ({ s, idx }))
      .filter(({ s }) => s.reps !== '' || s.weight !== '')
      .map(({ s, idx }) => {
        const clean = cleanSetForSave(s);
        const rest = effectiveRestMs(src, exIdx, idx);
        if(rest != null) clean.restBeforeMs = rest;
        if(!clean.setDurationMs){
          const auto = autoSetMs(src, exIdx, idx);
          if(auto != null) clean.setDurationMs = auto;
        }
        return clean;
      })
  })).filter(ex => ex.sets.length > 0);
}
function buildDayNote(){
  return joinNotes(cleanNote(current.note, DAY_NOTE_MAX), orphanNotes(current.exercises));
}
// A note with no new sets can still be added to a workout already saved today.
function canSaveDraft(exercises, note){
  if(exercises.length) return true;
  const todayKey = dateKey(new Date());
  return !!note && history.some(h => dateKey(new Date(h.date)) === todayKey && h.exercises.length);
}

// Normalizes one set for saving: numbers instead of input strings, drops
// stripped down to only ones with actual values (or removed entirely if
// none), and any still-running set timer finalized rather than saved
// mid-run or silently lost — same treatment Save Workout already gives the
// overall exercises array.
function cleanSetForSave(s){
  const clean = {
    reps: s.reps === '' ? '' : Number(s.reps),
    weight: s.weight === '' ? '' : Number(s.weight)
  };
  if(s.drops && s.drops.length){
    const drops = s.drops
      .filter(d => d.reps !== '' || d.weight !== '')
      .map(d => ({ reps: d.reps === '' ? '' : Number(d.reps), weight: d.weight === '' ? '' : Number(d.weight) }));
    if(drops.length) clean.drops = drops;
  }
  let setDurationMs = s.setDurationMs || 0;
  if(s.timerRunning && s.timerStartedAt) setDurationMs += Date.now() - s.timerStartedAt;
  if(setDurationMs) clean.setDurationMs = setDurationMs;
  if(s.restBeforeMs != null) clean.restBeforeMs = s.restBeforeMs;
  return clean;
}
function cleanSetsForSave(sets){
  return sets.filter(s => s.reps !== '' || s.weight !== '').map(cleanSetForSave);
}

// Live-updating registry for both running set timers and the current rest
// countdown: renderers register the DOM element to update and this ticks it
// directly by textContent — never a full re-render, so it can't steal focus
// from whatever input the user is currently typing into elsewhere on the
// page. Cleared and repopulated by each render pass; harmless if both the
// Today's Workout list and a History edit form are registering at once.
const liveSetTimerEls = new Map();
setInterval(() => {
  liveSetTimerEls.forEach(entry => {
    if(entry.type === 'running' && entry.set.timerRunning){
      entry.el.textContent = fmtShort(setElapsed(entry.set));
    } else if(entry.type === 'resting'){
      entry.el.textContent = 'Resting ' + fmtShort(Date.now() - entry.since);
    } else if(entry.type === 'autoset'){
      if(entry.set.loggedAt) entry.el.textContent = 'Set ' + fmtShort(Math.max(0, entry.set.loggedAt - entry.since));
      else if(Date.now() - entry.since <= MAX_AUTO_SET_MS) entry.el.textContent = 'Set ' + fmtShort(Date.now() - entry.since);
    }
  });
}, 1000);
const restBanner = document.getElementById('restBanner');
const restBannerTime = document.getElementById('restBannerTime');
function updateRestBanner(){
  const t = findRestingTarget(current.exercises);
  if(!t){ restBanner.style.display = 'none'; liveSetTimerEls.delete('restBanner'); return; }
  restBanner.style.display = 'block';
  restBannerTime.textContent = 'Resting ' + fmtShort(Date.now() - t.since);
  liveSetTimerEls.set('restBanner', { type:'resting', el: restBannerTime, since: t.since });
}

// The automatic set-time chip on a set: live while the set is in progress,
// final once its reps are written, with a ✕ to skip recording it.
function appendAutoSetChip(tools, exId, exercises, exIdx, idx, set, onMutate, onRerender){
  if(set.skipAutoTime || set.timerRunning || set.setDurationMs) return;
  if(!prevSetInWorkout(exercises, exIdx, idx)) return;
  const start = setStartMoment(set);
  if(start == null) return;
  const done = autoSetMs(exercises, exIdx, idx);
  const live = done == null && set.loggedAt == null && Date.now() - start <= MAX_AUTO_SET_MS;
  if(done == null && !live) return;
  const chip = document.createElement('span');
  chip.className = 'set-timer-live set-timer-auto';
  chip.textContent = 'Set ' + fmtShort(done != null ? done : Date.now() - start);
  tools.appendChild(chip);
  if(live) liveSetTimerEls.set(exId + ':' + idx + ':auto', { type:'autoset', el: chip, set, since: start });
  const skip = document.createElement('button');
  skip.type = 'button'; skip.className = 'set-skip-btn'; skip.textContent = '✕';
  skip.setAttribute('aria-label', 'Skip set time for this set');
  skip.addEventListener('click', () => { set.skipAutoTime = true; onMutate(); onRerender(); });
  tools.appendChild(skip);
}

function removeExercise(exId){
  current.exercises = current.exercises.filter(e => e.id !== exId);
  saveCurrent(); renderExercises();
  cancelAutoStopwatchIfNothingLogged();
}
// A stopwatch that started itself shouldn't keep running once nothing is logged.
// (One you started by hand is never touched.)
function cancelAutoStopwatchIfNothingLogged(){
  if(!(timer.running && timer.auto)) return;
  if(current.exercises.some(ex => ex.sets.some(s => s.reps !== ''))) return;
  timer = { running:false, elapsedMs:0, startedAt:null };
  saveTimer(); renderTimer();
}
function inputMode(input){ input.setAttribute('inputmode','decimal'); input.setAttribute('pattern','[0-9]*'); }

// Shared by Today's Workout and the History edit form so the drop-set /
// timer logic exists in exactly one place. `showTimer` gates the live
// Start/Stop set-timer control — off in the edit form, since "timing" a
// set from a past workout doesn't make sense; drop sets and the bodyweight
// toggle are still editable there since those are just data corrections.
// Takes the whole `exercises` array (not just this one) because rest
// tracking needs to look at the previous set even when that's in a
// different exercise.
function buildSetRow(exercises, exIdx, idx, card, opts){
  const { unit, showTimer, onMutate, onRerender, onRemoveSet, resumableTarget } = opts;
  const ex = exercises[exIdx];
  const set = ex.sets[idx];

  const row = document.createElement('div');
  row.className = 'set-row';
  const num = document.createElement('div');
  num.className = 'set-num'; num.textContent = idx + 1;

  const repsField = document.createElement('div'); repsField.className = 'set-field';
  const repsLabel = document.createElement('label'); repsLabel.textContent = 'REPS';
  const repsInput = document.createElement('input'); repsInput.type = 'number'; inputMode(repsInput);
  repsInput.value = set.reps;
  repsInput.addEventListener('input', e => { set.reps = e.target.value; if(showTimer) noteSetEdited(exercises, exIdx, idx); onMutate(); });
  repsField.appendChild(repsLabel); repsField.appendChild(repsInput);

  const weightField = document.createElement('div'); weightField.className = 'set-field';
  const weightLabel = document.createElement('label');
  weightLabel.textContent = (ex.bodyweight ? 'ADDED WEIGHT (' : 'WEIGHT (') + unit + ')';
  const weightInput = document.createElement('input'); weightInput.type = 'number'; inputMode(weightInput);
  weightInput.value = set.weight;
  weightInput.addEventListener('input', e => { set.weight = e.target.value; if(showTimer) noteSetEdited(exercises, exIdx, idx); onMutate(); });
  weightField.appendChild(weightLabel); weightField.appendChild(weightInput);

  const rm = document.createElement('button'); rm.className = 'remove-set'; rm.textContent = '✕';
  rm.setAttribute('aria-label', 'Remove set');
  rm.addEventListener('click', () => onRemoveSet(idx));

  row.appendChild(num); row.appendChild(repsField); row.appendChild(weightField); row.appendChild(rm);
  card.appendChild(row);

  const tools = document.createElement('div');
  tools.className = 'set-tools';

  const hasDrops = !!(set.drops && set.drops.length);
  const dropBtn = document.createElement('button');
  dropBtn.type = 'button';
  dropBtn.className = 'set-tool-btn' + (hasDrops ? ' active' : '');
  dropBtn.textContent = '⤵ Drop Set';
  dropBtn.setAttribute('aria-label', 'Toggle drop set');
  dropBtn.addEventListener('click', () => {
    if(set.drops && set.drops.length){ delete set.drops; } else { addDropStage(set); }
    onMutate(); onRerender();
  });
  tools.appendChild(dropBtn);

  if(showTimer){
    const isResumable = resumableTarget && resumableTarget.exIdx === exIdx && resumableTarget.idx === idx;
    // A set that's already been timed, isn't running, and is no longer the
    // one resumable set (i.e. you've since started a different set or
    // exercise) is finished business — no button, just its finalized time,
    // so it can never be accidentally resumed after you've moved on.
    const isLocked = !set.timerRunning && set.setDurationMs && !isResumable;

    if(isLocked){
      const doneEl = document.createElement('span');
      doneEl.className = 'set-timer-live set-timer-done';
      doneEl.textContent = fmtShort(set.setDurationMs);
      tools.appendChild(doneEl);
    } else {
      const timerBtn = document.createElement('button');
      timerBtn.type = 'button';
      timerBtn.className = 'set-tool-btn set-timer-btn' + (set.timerRunning ? ' running' : '');
      timerBtn.textContent = set.timerRunning ? '■ Stop' : (set.setDurationMs ? '▶ Resume' : '▶ Start Set');
      timerBtn.addEventListener('click', () => {
        if(set.timerRunning) stopSetTimer(exercises, exIdx, idx); else startSetTimer(exercises, exIdx, idx);
        onMutate(); onRerender();
      });
      tools.appendChild(timerBtn);

      if(set.setDurationMs || set.timerRunning){
        const live = document.createElement('span');
        live.className = 'set-timer-live';
        live.textContent = fmtShort(setElapsed(set));
        tools.appendChild(live);
        liveSetTimerEls.set(ex.id + ':' + idx + ':running', { type:'running', el: live, set });
      }
    }
    const restMs = effectiveRestMs(exercises, exIdx, idx);
    if(restMs != null){
      const restEl = document.createElement('span');
      restEl.className = 'set-rest-readout';
      restEl.textContent = 'Rest ' + fmtShort(restMs);
      tools.appendChild(restEl);
    }
    appendAutoSetChip(tools, ex.id, exercises, exIdx, idx, set, onMutate, onRerender);
  }
  card.appendChild(tools);

  if(hasDrops){
    const dropsWrap = document.createElement('div');
    dropsWrap.className = 'drop-stages';
    set.drops.forEach((drop, dIdx) => {
      const dRow = document.createElement('div');
      dRow.className = 'drop-row';
      const dNum = document.createElement('div'); dNum.className = 'drop-num'; dNum.textContent = '↳' + (dIdx + 1);

      const dRepsField = document.createElement('div'); dRepsField.className = 'set-field';
      const dRepsLabel = document.createElement('label'); dRepsLabel.textContent = 'REPS';
      const dRepsInput = document.createElement('input'); dRepsInput.type = 'number'; inputMode(dRepsInput);
      dRepsInput.value = drop.reps;
      dRepsInput.addEventListener('input', e => { drop.reps = e.target.value; if(showTimer) noteSetEdited(exercises, exIdx, idx); onMutate(); });
      dRepsField.appendChild(dRepsLabel); dRepsField.appendChild(dRepsInput);

      const dWeightField = document.createElement('div'); dWeightField.className = 'set-field';
      const dWeightLabel = document.createElement('label'); dWeightLabel.textContent = 'WEIGHT (' + unit + ')';
      const dWeightInput = document.createElement('input'); dWeightInput.type = 'number'; inputMode(dWeightInput);
      dWeightInput.value = drop.weight;
      dWeightInput.addEventListener('input', e => { drop.weight = e.target.value; if(showTimer) noteSetEdited(exercises, exIdx, idx); onMutate(); });
      dWeightField.appendChild(dWeightLabel); dWeightField.appendChild(dWeightInput);

      const dRm = document.createElement('button'); dRm.className = 'remove-set'; dRm.textContent = '✕';
      dRm.setAttribute('aria-label', 'Remove drop');
      dRm.addEventListener('click', () => { removeDropStage(set, dIdx); onMutate(); onRerender(); });

      dRow.appendChild(dNum); dRow.appendChild(dRepsField); dRow.appendChild(dWeightField); dRow.appendChild(dRm);
      dropsWrap.appendChild(dRow);
    });

    const addDropBtn = document.createElement('button');
    addDropBtn.type = 'button';
    addDropBtn.className = 'add-drop-btn';
    addDropBtn.textContent = '+ Add Drop';
    addDropBtn.addEventListener('click', () => { addDropStage(set); onMutate(); onRerender(); });
    dropsWrap.appendChild(addDropBtn);

    card.appendChild(dropsWrap);
  }
}

function renderExercises(focusId){
  const unit = getWeightUnit().toUpperCase();
  exerciseList.innerHTML = '';
  liveSetTimerEls.clear();
  const resumableTarget = findResumableTarget(current.exercises);
  current.exercises.forEach((ex, exIdx) => {
    const card = document.createElement('div');
    card.className = 'exercise';

    const head = document.createElement('div');
    head.className = 'exercise-head';
    const nameInput = document.createElement('input');
    nameInput.className = 'exercise-name';
    nameInput.placeholder = 'Exercise name';
    nameInput.value = ex.name;
    const removeBtn = document.createElement('button');
    removeBtn.className = 'remove-exercise';
    removeBtn.textContent = '✕';
    removeBtn.setAttribute('aria-label', 'Remove exercise');
    removeBtn.addEventListener('click', () => removeExercise(ex.id));
    head.appendChild(nameInput); head.appendChild(removeBtn);
    card.appendChild(head);

    const muscleSelect = createMuscleSelect(ex.muscle, (value) => {
      ex.muscle = value; saveCurrent();
      rememberExercise(ex.name, value, ex.bodyweight);
    });
    card.appendChild(muscleSelect);

    const bwLabel = document.createElement('label');
    bwLabel.className = 'bodyweight-toggle';
    const bwCheckbox = document.createElement('input');
    bwCheckbox.type = 'checkbox';
    bwCheckbox.checked = !!ex.bodyweight;
    bwCheckbox.addEventListener('change', e => {
      ex.bodyweight = e.target.checked; saveCurrent();
      rememberExercise(ex.name, ex.muscle, ex.bodyweight);
      renderExercises();
    });
    bwLabel.appendChild(bwCheckbox);
    bwLabel.appendChild(document.createTextNode('Bodyweight exercise'));
    card.appendChild(bwLabel);

    const lastPerfEl = document.createElement('div');
    lastPerfEl.className = 'last-performance';
    function updateLastPerf(){
      const perf = getLastPerformance(ex.name);
      if(perf){
        lastPerfEl.innerHTML = '<b>Last:</b> ' + formatSetsInline(perf.sets);
        lastPerfEl.style.display = 'block';
      } else {
        lastPerfEl.style.display = 'none';
      }
    }
    updateLastPerf();
    card.appendChild(lastPerfEl);

    nameInput.addEventListener('input', e => { ex.name = e.target.value; saveCurrent(); updateLastPerf(); });
    nameInput.addEventListener('blur', () => {
      rememberExercise(ex.name, ex.muscle, ex.bodyweight);
      if(!ex.muscle){
        const known = getMuscleForExercise(ex.name);
        if(known){ ex.muscle = known; muscleSelect.value = known; saveCurrent(); }
      }
    });
    attachExerciseAutocomplete(nameInput, (name) => {
      ex.name = name; saveCurrent(); updateLastPerf();
      const known = getMuscleForExercise(name);
      if(known){ ex.muscle = known; muscleSelect.value = known; }
      rememberExercise(name, ex.muscle, ex.bodyweight);
      saveCurrent();
    });

    ex.sets.forEach((set, idx) => {
      buildSetRow(current.exercises, exIdx, idx, card, {
        unit, showTimer: true, resumableTarget,
        onMutate: saveCurrent,
        onRerender: renderExercises,
        onRemoveSet: (i) => removeSet(ex.id, i)
      });
    });

    const addSetBtn = document.createElement('button');
    addSetBtn.className = 'add-set-btn'; addSetBtn.textContent = '+';
    addSetBtn.setAttribute('aria-label', 'Add set');
    addSetBtn.addEventListener('click', () => addSet(ex.id));
    card.appendChild(addSetBtn);

    const timing = draftTimingSummary(current.exercises, exIdx);
    if(timing){
      const summary = document.createElement('div');
      summary.className = 'exercise-timing-summary';
      summary.textContent = `Set time: ${fmtShort(timing.setTimeMs)} · Rest time: ${fmtShort(timing.restTimeMs)}`;
      card.appendChild(summary);
    }

    card.appendChild(createNoteField(ex, { addLabel: '+ Add note', placeholder: 'Note for this exercise (optional)', max: EXERCISE_NOTE_MAX, onInput: saveCurrent }));

    exerciseList.appendChild(card);
    if(focusId === ex.id) nameInput.focus();
  });
  dayNoteSlot.innerHTML = '';
  dayNoteSlot.appendChild(createNoteField(current, { addLabel: '+ Add note for today', placeholder: "Today's note (optional)", max: DAY_NOTE_MAX, onInput: saveCurrent }));
  updateRestBanner();
  renderTodayLoadSummary();
}

addExerciseBtn.addEventListener('click', () => addExercise(true));

// Save Workout opens a final check first: the complete workout as it will
// be stored (including the automatic set / rest times) plus the session
// time. Modify drops back to the editable list with nothing changed; Confirm
// & Save is the real save — it also stops the stopwatch and stores its time
// with the workout, so a forgotten Stop never loses the session length.
const reviewOverlay = document.getElementById('reviewOverlay');
const reviewMeta = document.getElementById('reviewMeta');
const reviewNote = document.getElementById('reviewNote');
const reviewBody = document.getElementById('reviewBody');
const reviewModifyBtn = document.getElementById('reviewModifyBtn');
const reviewConfirmBtn = document.getElementById('reviewConfirmBtn');

function openWorkoutReview(clean, dayNote){
  const unit = getWeightUnit();
  const sets = clean.reduce((n, ex) => n + ex.sets.length, 0);
  const load = clean.reduce((sum, ex) => sum + computeSetVolume(ex.sets, ex.bodyweight), 0);
  const elapsed = currentElapsed();
  const lines = [
    clean.length
      ? `${clean.length} exercise${clean.length === 1 ? '' : 's'} · ${sets} set${sets === 1 ? '' : 's'}` + (load > 0 ? ` · ${formatCompactLoad(load)} ${unit} load` : '')
      : "Adds a note to today's saved workout",
    elapsed > 0 ? `Session time ${fmt(elapsed)} — stops and is saved with this workout` : 'Stopwatch not started — no session time will be saved'
  ];
  reviewMeta.innerHTML = '';
  lines.forEach(t => { const d = document.createElement('div'); d.textContent = t; reviewMeta.appendChild(d); });

  const notes = [];
  const rawSets = current.exercises.reduce((n, ex) => n + ex.sets.length, 0);
  if(rawSets > sets) notes.push(`${rawSets - sets} empty set${rawSets - sets === 1 ? '' : 's'} won't be saved.`);
  if(clean.some(ex => ex.name === 'Unnamed exercise')) notes.push('An exercise has no name — tap Modify to name it.');
  if(elapsed > 4 * 3600 * 1000) notes.push('The session time is over 4 hours — if the stopwatch was left running, tap Modify and Reset it.');
  reviewNote.textContent = notes.join(' ');
  reviewNote.style.display = notes.length ? 'block' : 'none';

  reviewBody.innerHTML = '';
  clean.forEach(ex => reviewBody.appendChild(renderExerciseBlock(ex, { block:'hist-exercise', name:'hist-exercise-name', line:'hist-set-line' })));
  if(dayNote) reviewBody.appendChild(noteBlock(dayNote, "Today's note"));

  reviewOverlay.classList.add('open');
  reviewConfirmBtn.disabled = false;
  reviewConfirmBtn.focus();
}
function closeWorkoutReview(){ reviewOverlay.classList.remove('open'); }

saveWorkoutBtn.addEventListener('click', () => {
  const clean = buildDraftForSave();
  const dayNote = buildDayNote();
  if(!canSaveDraft(clean, dayNote)){
    if(dayNote) saveDraftAsRestNote();
    else alert('Log at least one set before saving.');
    return;
  }
  openWorkoutReview(clean, dayNote);
});
reviewModifyBtn.addEventListener('click', () => {
  closeWorkoutReview();
  exerciseList.scrollIntoView({ behavior:'smooth', block:'start' });
});
reviewOverlay.addEventListener('click', (e) => { if(e.target === reviewOverlay) closeWorkoutReview(); });
document.addEventListener('keydown', (e) => { if(e.key === 'Escape' && reviewOverlay.classList.contains('open')) closeWorkoutReview(); });

reviewConfirmBtn.addEventListener('click', () => {
  reviewConfirmBtn.disabled = true; // no double-saves
  const cleanExercises = buildDraftForSave();
  const dayNote = buildDayNote();
  if(!canSaveDraft(cleanExercises, dayNote)){ closeWorkoutReview(); return; }

  cleanExercises.forEach(ex => rememberExercise(ex.name, ex.muscle, ex.bodyweight));

  // Final save ends the session: stop the stopwatch and register its time.
  const elapsed = currentElapsed();
  timer = { running:false, elapsedMs:0, startedAt:null };
  saveTimer(); renderTimer();

  commitToTodayEntry(cleanExercises, elapsed, dayNote);

  current = { exercises: [] };
  saveCurrent();
  renderExercises();
  closeWorkoutReview();

  renderHistory();
  renderCalendar();
  renderProgress();
  renderAttendance();
  refreshSyncBadge();
});

// Every save (exercises and/or time) lands in a single history record per
// calendar day. If today already has one, the new exercises are appended
// to it and the elapsed time is added to its running total, then the whole
// thing is re-synced (delete-old-rows + re-append) so the Sheet ends up
// with exactly one consistent block for the day rather than duplicates.
// If today has no entry yet, a fresh one is created and queued normally.
function commitToTodayEntry(newExercises, elapsedMs, note){
  const todayKey = dateKey(new Date());
  const existing = history.find(h => dateKey(new Date(h.date)) === todayKey);

  if(existing){
    const mergedExercises = existing.exercises.concat(newExercises);
    existing.durationMs = (existing.durationMs || 0) + (elapsedMs || 0);
    if(note) existing.note = joinNotes(existing.note, note);
    saveEditedEntry(existing, mergedExercises); // saved to disk synchronously; Sheet sync runs in background
    foldRestNotes();
  } else {
    const id = uid();
    const entry = {
      id,
      mergedIds: [id],
      date: new Date().toISOString(),
      durationMs: elapsedMs || 0,
      exercises: newExercises,
      synced: false,
      ...(note ? { note } : {})
    };
    history.unshift(entry);
    saveHistory();
    foldRestNotes();
    syncAll(false);
  }
}

// ---------- History ----------
const historyList = document.getElementById('historyList');
const historyEmptyNote = document.getElementById('historyEmptyNote');
const historySearch = document.getElementById('historySearch');

let editingEntryId = null;
let editDraft = null; // { id, baseCount, exercises } — survives re-renders while editing
// Background work (sync / import) must not rebuild the list under someone's fingers.
function renderHistoryUnlessEditing(){ if(!editingEntryId) renderHistory(); }

function formatDate(iso){
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {weekday:'short', month:'short', day:'numeric'}) +
    ' · ' + d.toLocaleTimeString(undefined, {hour:'numeric', minute:'2-digit'});
}

function matchesHistoryQuery(entry, query){
  if(entry.exercises.some(ex => ex.name.toLowerCase().includes(query) || (ex.note || '').toLowerCase().includes(query))) return true;
  if((entry.note || '').toLowerCase().includes(query)) return true;
  return formatDate(entry.date).toLowerCase().includes(query);
}

function restDateLabel(iso){
  return new Date(iso).toLocaleDateString(undefined, { weekday:'short', month:'short', day:'numeric' });
}
function matchesRestQuery(item, query){
  return (restNotes[item.restKey] || '').toLowerCase().includes(query)
    || (restDateLabel(item.date) + ' rest day' + (sickDays[item.restKey] ? ' sick day' : '')).toLowerCase().includes(query);
}
function renderRestHistoryItem({ restKey, date }){
  const editId = 'rest:' + restKey;
  const isEditing = editingEntryId === editId;
  const item = document.createElement('div');
  item.className = 'history-item';
  const head = document.createElement('div');
  head.className = 'history-head';
  head.innerHTML = `
    <div>
      <div class="history-date">${restDateLabel(date)}<span class="sync-tag${sickDays[restKey] ? ' sick' : ''}">${sickDays[restKey] ? 'Sick day' : 'Rest day'}</span></div>
      <div class="history-meta">Not counted as a workout${restNotes[restKey] ? ' · has note' : ''}</div>
    </div>
    <div class="history-chevron">▾</div>
  `;
  const body = document.createElement('div');
  body.className = 'history-body' + (isEditing ? ' open' : '');
  if(isEditing){
    if(!editDraft || editDraft.id !== editId) editDraft = { id: editId, note: restNotes[restKey] || '', sick: !!sickDays[restKey] };
    const done = () => { editingEntryId = null; editDraft = null; };
    const sickLabel = document.createElement('label');
    sickLabel.className = 'bodyweight-toggle';
    const sickBox = document.createElement('input');
    sickBox.type = 'checkbox'; sickBox.checked = editDraft.sick;
    sickBox.addEventListener('change', () => { editDraft.sick = sickBox.checked; });
    sickLabel.appendChild(sickBox);
    sickLabel.appendChild(document.createTextNode('Sick day'));
    body.appendChild(sickLabel);
    body.appendChild(createNoteTextarea(editDraft.note, value => { editDraft.note = value; }));
    body.appendChild(actionRow('Save Changes',
      () => { const { note, sick } = editDraft; done(); setRestDay(restKey, note, sick); afterRestNoteChange(); },
      () => { done(); renderHistory(); }));
  } else {
    if(restNotes[restKey]) body.appendChild(noteBlock(restNotes[restKey]));
    const actions = document.createElement('div');
    actions.className = 'hist-actions';
    const editBtn = document.createElement('button');
    editBtn.className = 'btn-ghost'; editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', () => { editingEntryId = editId; editDraft = null; renderHistory(); });
    const delBtn = document.createElement('button');
    delBtn.className = 'btn-danger'; delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', async () => {
      const what = sickDays[restKey] ? 'sick day' : 'rest day note';
      const ok = await confirmDialog({ title: `Delete ${what}?`, message: `The ${what} for ${restDateLabel(date)} will be removed.`, confirmLabel: 'Delete' });
      if(!ok) return;
      setRestDay(restKey, '', false);
      afterRestNoteChange();
    });
    actions.appendChild(editBtn); actions.appendChild(delBtn);
    body.appendChild(actions);
  }
  head.addEventListener('click', () => { if(!isEditing) body.classList.toggle('open'); });
  item.appendChild(head); item.appendChild(body);
  return item;
}

const historyPeriodNav = document.getElementById('historyPeriodNav');
const historyPeriodLabel = document.getElementById('historyPeriodLabel');
const historyPeriodPrev = document.getElementById('historyPeriodPrev');
const historyPeriodNext = document.getElementById('historyPeriodNext');

// History pages one calendar week at a time (same Monday-start week as
// Attendance) with left/right arrows — no growing list. Defaults to the
// week containing your most recent workout; the right arrow disables once
// you're on that week, since there's nothing newer to page to. A search
// bypasses the week boundary entirely and searches full history, hiding
// the pager — "which week" stops being the relevant question once you're
// looking for something specific.
let historyPageWeek = null;
let historyNewestSeen = null;
// If you were on the newest page and something newer arrives, move with it;
// if you had paged back to look at older data, stay where you are.
function followNewest(page, seenTime, newest){
  if(!page || page > newest || (page.getTime() === seenTime && newest.getTime() !== seenTime)) return newest;
  return page;
}

function renderHistory(){
  historyList.innerHTML = '';
  const query = historySearch.value.trim().toLowerCase();
  const searching = !!query;
  // Rest day notes sit in the same list, in date order.
  const restItems = restDayKeys().filter(key => !dayHasWorkout(key)).map(key => {
    const [y, m, d] = key.split('-').map(Number);
    return { restKey: key, date: new Date(y, m - 1, d, 12).toISOString() };
  });
  const all = history.concat(restItems).sort((a, b) => new Date(b.date) - new Date(a.date));
  // The note being edited may have just become part of a workout.
  if(editingEntryId && editingEntryId.startsWith('rest:') && !restItems.some(r => 'rest:' + r.restKey === editingEntryId)){
    editingEntryId = null; editDraft = null;
  }
  const matched = searching
    ? all.filter(h => h.restKey ? matchesRestQuery(h, query) : matchesHistoryQuery(h, query))
    : all;

  let visible = matched;
  if(searching || matched.length === 0){
    historyPeriodNav.style.display = 'none';
  } else {
    const newestWeek = weekStartOf(matched[0].date);
    historyPageWeek = followNewest(historyPageWeek, historyNewestSeen, newestWeek);
    historyNewestSeen = newestWeek.getTime();
    const weekEndExclusive = new Date(historyPageWeek.getFullYear(), historyPageWeek.getMonth(), historyPageWeek.getDate() + 7);
    visible = matched.filter(h => { const d = new Date(h.date); return d >= historyPageWeek && d < weekEndExclusive; });

    historyPeriodNav.style.display = 'flex';
    historyPeriodLabel.textContent = weekRangeLabel(historyPageWeek);
    historyPeriodPrev.disabled = !matched.some(h => new Date(h.date) < historyPageWeek);
    historyPeriodNext.disabled = historyPageWeek >= newestWeek;
  }

  if(all.length === 0){
    historyEmptyNote.style.display = 'block';
    historyEmptyNote.textContent = 'No saved workouts yet.';
  } else if(matched.length === 0){
    historyEmptyNote.style.display = 'block';
    historyEmptyNote.textContent = `No workouts match "${historySearch.value.trim()}".`;
  } else if(!searching && visible.length === 0){
    historyEmptyNote.style.display = 'block';
    historyEmptyNote.textContent = 'No workouts logged this week.';
  } else {
    historyEmptyNote.style.display = 'none';
  }

  visible.forEach(entry => {
    if(entry.restKey){ historyList.appendChild(renderRestHistoryItem(entry)); return; }
    const item = document.createElement('div');
    item.className = 'history-item';

    const head = document.createElement('div');
    head.className = 'history-head';
    const setCount = entry.exercises.reduce((n,e) => n + e.sets.length, 0);
    head.innerHTML = `
      <div>
        <div class="history-date">${formatDate(entry.date)}<span class="sync-tag ${entry.synced?'synced':''}">${entry.synced?'Synced':'Pending'}</span></div>
        <div class="history-meta">${entry.exercises.length} exercise${entry.exercises.length===1?'':'s'} · ${setCount} set${setCount===1?'':'s'} · ${fmt(entry.durationMs||0)} · ${formatCompactLoad(totalLoadForEntry(entry))} ${getWeightUnit()} load${entry.note || entry.exercises.some(e => e.note) ? ' · has note' : ''}</div>
      </div>
      <div class="history-chevron">▾</div>
    `;

    const body = document.createElement('div');
    body.className = 'history-body';
    const isEditing = editingEntryId === entry.id;
    if(isEditing) body.classList.add('open');

    if(isEditing){
      renderEditForm(body, entry);
    } else {
      entry.exercises.forEach(ex => {
        body.appendChild(renderExerciseBlock(ex, { block:'hist-exercise', name:'hist-exercise-name', line:'hist-set-line' }));
      });
      if(entry.note) body.appendChild(noteBlock(entry.note, 'Day note'));

      const actions = document.createElement('div');
      actions.className = 'hist-actions';

      const editBtn = document.createElement('button');
      editBtn.className = 'btn-ghost'; editBtn.textContent = 'Edit';
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        editingEntryId = entry.id;
        editDraft = null;
        renderHistory();
      });

      const delBtn = document.createElement('button');
      delBtn.className = 'btn-danger'; delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteWorkout(entry);
      });

      actions.appendChild(editBtn);
      actions.appendChild(delBtn);
      body.appendChild(actions);
    }

    head.addEventListener('click', () => { if(!isEditing) body.classList.toggle('open'); });

    item.appendChild(head); item.appendChild(body);
    historyList.appendChild(item);
  });
}

historyPeriodPrev.addEventListener('click', () => {
  historyPageWeek = new Date(historyPageWeek.getFullYear(), historyPageWeek.getMonth(), historyPageWeek.getDate() - 7);
  renderHistory();
});
historyPeriodNext.addEventListener('click', () => {
  historyPageWeek = new Date(historyPageWeek.getFullYear(), historyPageWeek.getMonth(), historyPageWeek.getDate() + 7);
  renderHistory();
});

historySearch.addEventListener('input', () => renderHistory());

// In-place workout editor: edits a working copy so Cancel is a no-op, and
// Save re-syncs by deleting the old tagged rows and re-appending corrected
// ones (reusing the exact same functions the delete feature already uses).
function renderEditForm(container, entry){
  if(!editDraft || editDraft.id !== entry.id){
    editDraft = { id: entry.id, baseCount: entry.exercises.length, exercises: JSON.parse(JSON.stringify(entry.exercises)),
      note: entry.note || '', baseNote: entry.note || '' };
  }
  const draft = editDraft.exercises;

  const wrap = document.createElement('div');
  wrap.className = 'edit-form';
  const exList = document.createElement('div');
  wrap.appendChild(exList);

  function renderDraftExercises(){
    exList.innerHTML = '';
    draft.forEach((ex, exIdx) => {
      const card = document.createElement('div');
      card.className = 'exercise';

      const head = document.createElement('div');
      head.className = 'exercise-head';
      const nameInput = document.createElement('input');
      nameInput.className = 'exercise-name'; nameInput.placeholder = 'Exercise name'; nameInput.value = ex.name;
      const rmEx = document.createElement('button');
      rmEx.className = 'remove-exercise'; rmEx.textContent = '✕'; rmEx.setAttribute('aria-label', 'Remove exercise');
      rmEx.addEventListener('click', () => { draft.splice(exIdx, 1); renderDraftExercises(); });
      head.appendChild(nameInput); head.appendChild(rmEx);
      card.appendChild(head);

      const muscleSelect = createMuscleSelect(ex.muscle, (value) => {
        ex.muscle = value;
        rememberExercise(ex.name, value, ex.bodyweight);
      });
      card.appendChild(muscleSelect);

      const bwLabel = document.createElement('label');
      bwLabel.className = 'bodyweight-toggle';
      const bwCheckbox = document.createElement('input');
      bwCheckbox.type = 'checkbox';
      bwCheckbox.checked = !!ex.bodyweight;
      bwCheckbox.addEventListener('change', e => {
        ex.bodyweight = e.target.checked;
        rememberExercise(ex.name, ex.muscle, ex.bodyweight);
        renderDraftExercises();
      });
      bwLabel.appendChild(bwCheckbox);
      bwLabel.appendChild(document.createTextNode('Bodyweight exercise'));
      card.appendChild(bwLabel);

      nameInput.addEventListener('input', e => { ex.name = e.target.value; });
      nameInput.addEventListener('blur', () => {
        rememberExercise(ex.name, ex.muscle, ex.bodyweight);
        if(!ex.muscle){
          const known = getMuscleForExercise(ex.name);
          if(known){ ex.muscle = known; muscleSelect.value = known; }
        }
      });
      attachExerciseAutocomplete(nameInput, (name) => {
        ex.name = name;
        const known = getMuscleForExercise(name);
        if(known){ ex.muscle = known; muscleSelect.value = known; }
        rememberExercise(name, ex.muscle, ex.bodyweight);
      });

      ex.sets.forEach((set, idx) => {
        buildSetRow(draft, exIdx, idx, card, {
          unit: getWeightUnit().toUpperCase(), showTimer: false,
          onMutate: () => {},
          onRerender: renderDraftExercises,
          onRemoveSet: (i) => {
            ex.sets.splice(i, 1);
            if(ex.sets.length === 0) ex.sets.push({ reps:'', weight:'' });
            renderDraftExercises();
          }
        });
      });

      const addSetBtn = document.createElement('button');
      addSetBtn.className = 'add-set-btn'; addSetBtn.textContent = '+'; addSetBtn.setAttribute('aria-label', 'Add set');
      addSetBtn.addEventListener('click', () => { ex.sets.push({ reps:'', weight:'' }); renderDraftExercises(); });
      card.appendChild(addSetBtn);

      const timing = exerciseTimingSummary(ex);
      if(timing){
        const summary = document.createElement('div');
        summary.className = 'exercise-timing-summary';
        summary.textContent = `Set time: ${fmtShort(timing.setTimeMs)} · Rest time: ${fmtShort(timing.restTimeMs)}`;
        card.appendChild(summary);
      }

      card.appendChild(createNoteField(ex, { addLabel: '+ Add note', placeholder: 'Note for this exercise (optional)', max: EXERCISE_NOTE_MAX, onInput: () => {} }));

      exList.appendChild(card);
    });
  }
  renderDraftExercises();

  const addExBtn = document.createElement('button');
  addExBtn.className = 'add-exercise-btn'; addExBtn.textContent = '+ Add Exercise';
  addExBtn.addEventListener('click', () => { draft.push({ id: uid(), name:'', muscle:'', sets:[{reps:'', weight:''}] }); renderDraftExercises(); });
  wrap.appendChild(addExBtn);

  wrap.appendChild(createNoteField(editDraft, { addLabel: '+ Add note for this day', placeholder: 'Note for this day (optional)', max: DAY_NOTE_MAX, onInput: () => {} }));

  const actionsRow = document.createElement('div');
  actionsRow.className = 'edit-actions';
  const saveBtn = document.createElement('button'); saveBtn.className = 'btn-primary'; saveBtn.textContent = 'Save Changes';
  const cancelBtn = document.createElement('button'); cancelBtn.className = 'btn-ghost'; cancelBtn.textContent = 'Cancel';

  saveBtn.addEventListener('click', () => {
    const cleaned = draft
      .map(ex => ({
        name: sanitizeText(ex.name || 'Unnamed exercise').trim() || 'Unnamed exercise',
        muscle: ex.muscle || '',
        bodyweight: !!ex.bodyweight,
        ...(cleanNote(ex.note) ? { note: cleanNote(ex.note) } : {}),
        sets: cleanSetsForSave(ex.sets)
      }))
      .filter(ex => ex.sets.length > 0);
    if(cleaned.length === 0){ alert('A workout needs at least one set.'); return; }

    // Anything appended to this day while the form was open (a workout saved or
    // imported meanwhile) is kept, not overwritten by the older draft.
    const addedMeanwhile = entry.exercises.slice(editDraft ? editDraft.baseCount : entry.exercises.length);
    const baseNote = editDraft.baseNote;
    const noteAddedMeanwhile = (entry.note || '').startsWith(baseNote) ? (entry.note || '').slice(baseNote.length).trim() : '';
    const dayNote = joinNotes(joinNotes(cleanNote(editDraft.note, DAY_NOTE_MAX), orphanNotes(draft)), noteAddedMeanwhile);
    if(dayNote) entry.note = dayNote; else delete entry.note;
    editingEntryId = null; editDraft = null;
    saveEditedEntry(entry, cleaned.concat(addedMeanwhile));
    renderHistory();
    renderCalendar();
    renderProgress();
    renderAttendance();
  });
  cancelBtn.addEventListener('click', () => { editingEntryId = null; editDraft = null; renderHistory(); });

  actionsRow.appendChild(saveBtn); actionsRow.appendChild(cancelBtn);
  wrap.appendChild(actionsRow);
  container.appendChild(wrap);
}

// Always written to this device first — the Sheet upload happens afterwards in
// the background, so closing the app (or a slow connection) can never lose the
// change. Until it uploads, the entry shows as Pending and is retried.
function saveEditedEntry(entry, newExercises){
  entry.exercises = newExercises;
  newExercises.forEach(ex => rememberExercise(ex.name, ex.muscle, ex.bodyweight));
  markDirty(entry);
  saveHistory();
  if(userEmail) syncAll(false);
}

// ---------- Delete with undo ----------
// Local removal is immediate; the matching Sheet rows are only actually
// deleted once the undo window closes, so Undo never needs to talk to
// Google at all. The pending record is durable (localStorage), so if the
// app gets closed before the window closes, it's finalized on next launch
// instead of silently leaving orphan rows in the Sheet forever.
const toastEl = document.getElementById('toast');
let pendingDelete = null;

function showToast(message, actionLabel, actionFn){
  toastEl.innerHTML = '';
  const msg = document.createElement('span'); msg.textContent = message;
  const btn = document.createElement('button'); btn.className = 'toast-action'; btn.textContent = actionLabel;
  btn.addEventListener('click', actionFn);
  toastEl.appendChild(msg); toastEl.appendChild(btn);
  toastEl.classList.add('show');
}
function hideToast(){ toastEl.classList.remove('show'); }

function deleteWorkout(entry){
  if(pendingDelete) finalizePendingDelete();

  const index = history.findIndex(h => h.id === entry.id);
  if(index === -1) return;
  history.splice(index, 1);
  saveHistory();
  saveList(K_DELETED_IDS, loadList(K_DELETED_IDS).concat(entryIds(entry)));

  const pending = loadPendingDeletes();
  pending.push(entry);
  savePendingDeletes(pending);

  renderHistory(); renderCalendar(); renderProgress(); renderAttendance();

  pendingDelete = { entry, index };
  showToast('Workout deleted', 'Undo', undoDelete);
  pendingDelete.timeoutId = setTimeout(() => finalizePendingDelete(), 5000);
}

function undoDelete(){
  if(!pendingDelete) return;
  clearTimeout(pendingDelete.timeoutId);
  history.splice(pendingDelete.index, 0, pendingDelete.entry);
  saveHistory();
  savePendingDeletes(loadPendingDeletes().filter(e => e.id !== pendingDelete.entry.id));
  const undone = new Set(entryIds(pendingDelete.entry));
  saveList(K_DELETED_IDS, loadList(K_DELETED_IDS).filter(id => !undone.has(id)));
  renderHistory(); renderCalendar(); renderProgress(); renderAttendance();
  pendingDelete = null;
  hideToast();
}

function finalizePendingDelete(){
  if(!pendingDelete) return;
  clearTimeout(pendingDelete.timeoutId);
  const { entry } = pendingDelete;
  pendingDelete = null;
  hideToast();
  finalizeDeleteById(entry.id, entry);
}

function dequeueDelete(id){ savePendingDeletes(loadPendingDeletes().filter(e => e.id !== id)); }
// Signed out and never uploaded: there is nothing remote to clean up.
function isLocalOnlyDelete(entry){ return !userEmail && !entry.synced && getActiveIdentity() === LOCAL_IDENTITY; }

// Removes one queued deletion's rows. Call only while holding the Sheet lock.
// Always asks the Sheet, even for a "Pending" workout — an edited one still has
// its older rows up there.
async function removeQueuedDelete(entry){
  if(!userEmail || !loadPendingDeletes().some(e => e.id === entry.id)) return; // undone meanwhile
  await deleteFromSheet(entry);
  dequeueDelete(entry.id);
}
async function processPendingDeletesLocked(){
  for(const entry of loadPendingDeletes()){
    if(pendingDelete && pendingDelete.entry.id === entry.id) continue; // still undoable
    try{ await removeQueuedDelete(entry); }
    catch(err){ if(isRateLimit(err)) throw err; /* otherwise stays queued */ }
  }
}

// Attempts the remote cleanup for a queued deletion. Leaves it queued
// (rather than dropping it) whenever the remote delete couldn't actually
// happen yet, so it's retried by the next sync.
async function finalizeDeleteById(id, entryHint){
  const entry = entryHint || loadPendingDeletes().find(e => e.id === id);
  if(!entry) return;
  if(!userEmail){ if(isLocalOnlyDelete(entry)) dequeueDelete(id); return; }
  try{
    await getValidToken();
    await withSheetLock(() => removeQueuedDelete(entry));
  } catch(err){ /* offline or auth — retried by the next sync */ }
}

async function flushStalePendingDeletes(){
  const pending = loadPendingDeletes();
  for(const entry of pending){
    await finalizeDeleteById(entry.id, entry);
  }
}

// ---------- Calendar ----------
const calPrev = document.getElementById('calPrev');
const calNext = document.getElementById('calNext');
const calMonthLabel = document.getElementById('calMonthLabel');
const calGrid = document.getElementById('calGrid');
const dayDetail = document.getElementById('dayDetail');
const dayDetailTitle = document.getElementById('dayDetailTitle');
const dayDetailBody = document.getElementById('dayDetailBody');
const dayDetailClose = document.getElementById('dayDetailClose');
const dayDetailPrev = document.getElementById('dayDetailPrev');
const dayDetailNext = document.getElementById('dayDetailNext');

const today = new Date();
let calView = { year: today.getFullYear(), month: today.getMonth() }; // month 0-indexed

function dateKey(d){
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}

// Collapses any history entries sharing a calendar day into one, keeping the
// first entry's id (and so its Sheet rows) as the survivor and appending the
// rest's exercises/duration into it. Used as a one-time cleanup for data
// saved before "one entry per day" existed, and after restoring from the
// Sheet in case multiple devices synced the same day separately. Rows
// already in the Sheet for the entries that get merged away are left alone
// — merging is local-only; the next time that day is saved or edited, the
// re-sync naturally consolidates the Sheet side onto the surviving id too.
function mergeHistoryByDay(entries){
  const byDay = new Map();
  const order = [];
  entries.forEach(entry => {
    if(!entry.mergedIds) entry.mergedIds = [entry.id]; // backfill for entries saved before this field existed
    const key = dateKey(new Date(entry.date));
    if(byDay.has(key)){
      const base = byDay.get(key);
      base.exercises = base.exercises.concat(entry.exercises);
      base.durationMs = (base.durationMs || 0) + (entry.durationMs || 0);
      if(entry.note) base.note = joinNotes(base.note, entry.note);
      base.mergedIds = base.mergedIds.concat(entry.mergedIds);
      base.synced = false;
    } else {
      byDay.set(key, entry);
      order.push(key);
    }
  });
  return order.map(k => byDay.get(k)).sort((a, b) => new Date(b.date) - new Date(a.date));
}

function entriesByDay(){
  const map = {};
  history.forEach(entry => {
    const key = dateKey(new Date(entry.date));
    if(!map[key]) map[key] = [];
    map[key].push(entry);
  });
  return map;
}

// Distinct muscle groups trained across all entries logged that day, in the
// order first encountered, abbreviated (Chest→C, Triceps→Tri, etc.) and
// joined with "/" — e.g. two entries covering Chest and Triceps show "C/Tri".
function muscleAbbrForDay(entries){
  const seen = [];
  entries.forEach(entry => entry.exercises.forEach(ex => {
    if(ex.muscle && !seen.includes(ex.muscle)) seen.push(ex.muscle);
  }));
  if(seen.length === 0) return null;
  return seen.map(m => MUSCLE_ABBR[m] || m.slice(0, 1)).join('/');
}

const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DOW = ['M','T','W','T','F','S','S'];

function renderCalendar(){
  calMonthLabel.textContent = MONTH_NAMES[calView.month] + ' ' + calView.year;
  calGrid.innerHTML = '';

  DOW.forEach(d => {
    const el = document.createElement('div');
    el.className = 'cal-dow'; el.textContent = d;
    calGrid.appendChild(el);
  });

  const firstDay = new Date(calView.year, calView.month, 1);
  const startWeekday = (firstDay.getDay() + 6) % 7; // Monday-start: Sun(0)→6, Mon(1)→0, ...
  const daysInMonth = new Date(calView.year, calView.month + 1, 0).getDate();
  const map = entriesByDay();
  const todayKey = dateKey(today);
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  for(let i=0; i<startWeekday; i++){
    const el = document.createElement('div');
    el.className = 'cal-day empty';
    calGrid.appendChild(el);
  }

  for(let day=1; day<=daysInMonth; day++){
    const d = new Date(calView.year, calView.month, day);
    const key = dateKey(d);
    const entries = map[key];
    const isPastOrToday = d <= todayMidnight;
    const el = document.createElement('div');
    el.className = 'cal-day'
      + (entries ? ' has-workout' : '')
      + (!entries && isPastOrToday ? ' rest-day' : '')
      + (!entries && isPastOrToday && sickDays[key] ? ' sick-day' : '')
      + (key === todayKey ? ' today' : '');
    let marker = '';
    if(entries){
      const abbr = muscleAbbrForDay(entries);
      marker = abbr ? `<span class="cal-muscle">${abbr}</span>` : '<span class="cal-dot"></span>';
    } else if(isPastOrToday){
      marker = sickDays[key] ? '<span class="cal-sick">SICK</span>'
        : restNotes[key] ? '<span class="cal-note" title="Has a note">✎</span>'
        : '<span class="cal-dot-rest"></span>';
    }
    el.innerHTML = `<span>${day}</span>` + marker;
    el.addEventListener('click', () => showDayDetail(key));
    calGrid.appendChild(el);
  }
}

let currentDetailKey = null;

function showDayDetail(key){
  currentDetailKey = key;
  const [y,m,d] = key.split('-').map(Number);
  const label = new Date(y, m-1, d).toLocaleDateString(undefined, {weekday:'long', month:'long', day:'numeric'});
  dayDetailTitle.textContent = label;
  dayDetailBody.innerHTML = '';

  const entries = entriesByDay()[key];
  if(!entries || entries.length === 0){
    const note = document.createElement('div');
    note.className = 'dd-rest-note';
    note.textContent = sickDays[key] ? 'Sick day — no workout logged.' : 'Rest day — no workout logged.';
    dayDetailBody.appendChild(note);
  } else {
    const totalDuration = entries.reduce((sum, e) => sum + (e.durationMs || 0), 0);
    if(totalDuration > 0){
      const durationLine = document.createElement('div');
      durationLine.className = 'dd-duration';
      durationLine.textContent = 'Time: ' + fmt(totalDuration);
      dayDetailBody.appendChild(durationLine);
    }
    const totalLoad = entries.reduce((sum, e) => sum + totalLoadForEntry(e), 0);
    if(totalLoad > 0){
      const loadLine = document.createElement('div');
      loadLine.className = 'dd-duration';
      loadLine.textContent = 'Load: ' + formatCompactLoad(totalLoad) + ' ' + getWeightUnit();
      dayDetailBody.appendChild(loadLine);
    }
    entries.forEach(entry => {
      entry.exercises.forEach(ex => {
        dayDetailBody.appendChild(renderExerciseBlock(ex, { block:'dd-exercise', name:'dd-exercise-name', line:'dd-set-line' }));
      });
      if(entry.note) dayDetailBody.appendChild(noteBlock(entry.note, 'Day note'));
    });
  }

  // Rest days (today or earlier) can carry a note of their own.
  if(!dayHasWorkout(key) && key <= dateKey(new Date())) dayDetailBody.appendChild(createRestNoteSection(key));

  dayDetail.classList.add('open');
}

function shiftDetailDay(delta){
  if(!currentDetailKey) return;
  const [y,m,d] = currentDetailKey.split('-').map(Number);
  const next = new Date(y, m-1, d + delta);
  if(next.getFullYear() !== calView.year || next.getMonth() !== calView.month){
    calView = { year: next.getFullYear(), month: next.getMonth() };
    renderCalendar();
  }
  showDayDetail(dateKey(next));
}
dayDetailPrev.addEventListener('click', () => shiftDetailDay(-1));
dayDetailNext.addEventListener('click', () => shiftDetailDay(1));
dayDetailClose.addEventListener('click', () => dayDetail.classList.remove('open'));

calPrev.addEventListener('click', () => {
  calView.month--; if(calView.month < 0){ calView.month = 11; calView.year--; }
  dayDetail.classList.remove('open');
  renderCalendar();
});
calNext.addEventListener('click', () => {
  calView.month++; if(calView.month > 11){ calView.month = 0; calView.year++; }
  dayDetail.classList.remove('open');
  renderCalendar();
});

// ---------- Progress (progressive overload) ----------
// Status colors are duplicated here as hex (rather than referencing the CSS
// custom properties) because they're written into dynamically generated SVG
// markup — keep in sync with :root in index.html if the theme changes.
const TREND_COLOR = { improved:'#5fd88f', stable:'#4da8ff', declined:'#ff6b6b', none:'#8b9199' };
const CHART_INK = { line:'#2a2d31', muted:'#8b9199', text:'#ececee', ring:'#17191c' };

// Large volume/load totals (reps × weight, summed across sets) grow into
// 5-6 digit numbers within a few months of logging. Compact them the same
// way view/follower counts are compacted, everywhere a total is displayed —
// the underlying stored numbers (localStorage, Sheets) stay full-precision.
function formatCompactLoad(n){
  const r = Math.round(n);
  const abs = Math.abs(r);
  const trim = (s) => s.replace(/\.0$/, '');
  if(abs >= 1000000) return trim((r / 1000000).toFixed(2).replace(/0$/, '')) + 'M';
  if(abs >= 1000) return trim((r / 1000).toFixed(1)) + 'K';
  return String(r);
}

// A "stage" is one reps×weight pair — either a set's own main numbers, or
// one of its drop-set continuations. Splitting it out here means drop sets
// need no special case anywhere volume is summed: a plain set is just a
// stage list of length 1, identical to how it always worked.
function setStages(s){
  return (s.drops && s.drops.length) ? [{ reps:s.reps, weight:s.weight }, ...s.drops] : [{ reps:s.reps, weight:s.weight }];
}

// Bodyweight exercises have no numeric total without knowing body mass
// (not tracked by this app), so an unweighted stage counts its reps
// directly as load — keeps the number non-zero and still comparable
// session to session. A stage with added weight is unaffected: reps ×
// added-weight, same math as a normal weighted exercise.
function stageVolume(stage, isBodyweight){
  const reps = Number(stage.reps) || 0;
  const weight = Number(stage.weight) || 0;
  if(isBodyweight && weight === 0) return reps;
  return reps * weight;
}

function computeSetVolume(sets, isBodyweight){
  return sets.reduce((sum, s) => sum + setStages(s).reduce((ss, stage) => ss + stageVolume(stage, isBodyweight), 0), 0);
}

// Chronological (oldest-first) volume history for one exercise, each point
// tagged with its trend vs. the immediately previous session of the same
// exercise — the actual "progressive overload" comparison. A session within
// 2% of the previous one's volume counts as stable rather than a false
// improve/decline from rounding noise.
function getExerciseTrend(exerciseName){
  const key = exerciseName.trim().toLowerCase();
  if(!key) return [];
  const points = [];
  [...history].reverse().forEach(entry => {
    // Every block of this exercise that day counts, not just the first.
    const matches = entry.exercises.filter(e => e.name.trim().toLowerCase() === key && e.sets.length);
    if(matches.length){
      points.push({ date: entry.date, volume: matches.reduce((sum, m) => sum + computeSetVolume(m.sets, m.bodyweight), 0) });
    }
  });
  return points.map((p, i) => {
    if(i === 0) return { ...p, status: null, diffPct: null };
    const prev = points[i - 1];
    const diffPct = prev.volume === 0 ? (p.volume > 0 ? 100 : 0) : ((p.volume - prev.volume) / prev.volume) * 100;
    const status = Math.abs(diffPct) < 2 ? 'stable' : (diffPct > 0 ? 'improved' : 'declined');
    return { ...p, status, diffPct };
  });
}

// Only exercises with 2+ logged sessions have a trend to show.
function getTrendableExercises(){
  return getExerciseSuggestions().filter(name => getExerciseTrend(name).length >= 2);
}

function renderProgressChartSvg(points){
  const W = 320, H = 176, padL = 34, padR = 22, padT = 16, padB = 26;
  const plotW = W - padL - padR, plotH = H - padT - padB;

  const volumes = points.map(p => p.volume);
  const minV = Math.min(0, ...volumes);
  const rawMax = Math.max(...volumes, 1);
  const niceMax = Math.ceil(rawMax / 100) * 100;

  const xFor = (i) => points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;
  const yFor = (v) => padT + plotH - ((v - minV) / ((niceMax - minV) || 1)) * plotH;

  let svg = '';

  // Gridlines: 4 horizontal steps, hairline, recessive, with rounded value labels.
  const steps = 4;
  for(let s = 0; s <= steps; s++){
    const v = minV + (niceMax - minV) * (s / steps);
    const y = yFor(v);
    svg += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="${CHART_INK.line}" stroke-width="1"/>`;
    svg += `<text x="${padL - 6}" y="${y + 3}" text-anchor="end" font-size="9" fill="${CHART_INK.muted}" font-family="ui-monospace,monospace">${formatCompactLoad(v)}</text>`;
  }

  // Line segments, colored by the ending point's trend status.
  for(let i = 1; i < points.length; i++){
    const x1 = xFor(i - 1), y1 = yFor(points[i - 1].volume), x2 = xFor(i), y2 = yFor(points[i].volume);
    const color = TREND_COLOR[points[i].status] || TREND_COLOR.none;
    svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`;
  }

  // Points + sparse x-axis date labels (never every point past a handful).
  const labelEvery = points.length <= 6 ? 1 : Math.ceil(points.length / 5);
  points.forEach((p, i) => {
    const x = xFor(i), y = yFor(p.volume);
    const color = TREND_COLOR[p.status] || TREND_COLOR.none;
    svg += `<circle cx="${x}" cy="${y}" r="5" fill="${color}" stroke="${CHART_INK.ring}" stroke-width="2"/>`;
    if(i === 0 || i === points.length - 1 || i % labelEvery === 0){
      const d = new Date(p.date);
      svg += `<text x="${x}" y="${H - 8}" text-anchor="middle" font-size="9" fill="${CHART_INK.muted}" font-family="ui-monospace,monospace">${d.getMonth()+1}/${d.getDate()}</text>`;
    }
  });

  // Direct label: value at the endpoint only (the one point the story is about).
  const last = points[points.length - 1];
  const lx = xFor(points.length - 1), ly = yFor(last.volume);
  const labelAbove = ly > padT + 14;
  svg += `<text x="${lx}" y="${labelAbove ? ly - 10 : ly + 18}" text-anchor="middle" font-size="11" font-weight="700" fill="${CHART_INK.text}" font-family="ui-monospace,monospace">${formatCompactLoad(last.volume)}</text>`;

  return `<svg viewBox="0 0 ${W} ${H}" class="progress-chart" role="img" aria-label="Volume trend over time">${svg}</svg>`;
}

function renderProgressSummaryHtml(points){
  const last = points[points.length - 1];
  const unit = getWeightUnit();
  if(!last.status){
    return `First logged session — ${formatCompactLoad(last.volume)} ${unit} total volume. Log it again to see a trend.`;
  }
  const pct = Math.abs(Math.round(last.diffPct));
  if(last.status === 'stable'){
    return `<span class="trend-flat">→</span> About the same as last time (${formatCompactLoad(last.volume)} ${unit})`;
  }
  const cls = last.status === 'improved' ? 'trend-up' : 'trend-down';
  const arrow = last.status === 'improved' ? '↑' : '↓';
  const verb = last.status === 'improved' ? 'up' : 'down';
  return `<span class="${cls}">${arrow}</span> ${verb} ${pct}% vs last time (${formatCompactLoad(last.volume)} ${unit})`;
}

function renderProgressSessionList(points, container){
  container.innerHTML = '';
  [...points].reverse().forEach(p => {
    const row = document.createElement('div');
    row.className = 'progress-session-row';

    const dateSpan = document.createElement('span');
    dateSpan.className = 'progress-session-date';
    dateSpan.textContent = new Date(p.date).toLocaleDateString(undefined, { month:'short', day:'numeric' });

    const volSpan = document.createElement('span');
    volSpan.className = 'progress-session-volume';
    volSpan.textContent = formatCompactLoad(p.volume) + ' ' + getWeightUnit();

    const badge = document.createElement('span');
    if(p.status){
      badge.className = 'progress-session-badge ' + p.status;
      badge.textContent = p.status === 'improved' ? '↑ Improved' : p.status === 'declined' ? '↓ Declined' : '→ Stable';
    } else {
      badge.className = 'progress-session-badge';
      badge.textContent = 'First';
    }

    row.appendChild(dateSpan); row.appendChild(volSpan); row.appendChild(badge);
    container.appendChild(row);
  });
}

const progressExerciseSelect = document.getElementById('progressExerciseSelect');
const progressChartWrap = document.getElementById('progressChartWrap');
const progressLegend = document.getElementById('progressLegend');
const progressSummary = document.getElementById('progressSummary');
const progressSessionList = document.getElementById('progressSessionList');
const progressPeriodNav = document.getElementById('progressPeriodNav');
const progressPeriodLabel = document.getElementById('progressPeriodLabel');
const progressPeriodPrev = document.getElementById('progressPeriodPrev');
const progressPeriodNext = document.getElementById('progressPeriodNext');

function pointsInMonth(points, monthStart){
  const nextMonth = addMonths(monthStart, 1);
  return points.filter(p => { const d = new Date(p.date); return d >= monthStart && d < nextMonth; });
}

// Progress pages one calendar month at a time — the chart and session list
// both show only that month's sessions, never a longer rolling window.
// Left/right arrows step to the adjacent month; trend badges are still
// computed against the exercise's FULL history (getExerciseTrend) before
// the month filter is applied, so a session at the start of a month still
// correctly compares against the real last session of the month before.
// progressPageMonthFor tracks which exercise the current page belongs to,
// so switching exercises always resets to that exercise's own latest month
// rather than reusing a stale page from a different exercise.
let progressPageMonth = null;
let progressPageMonthFor = null;
let progressNewestSeen = null;

function renderProgressForExercise(name){
  const allPoints = getExerciseTrend(name);
  if(progressPageMonthFor !== name){ progressPageMonth = null; progressNewestSeen = null; progressPageMonthFor = name; }

  if(allPoints.length === 0){
    progressPeriodNav.style.display = 'none';
    progressChartWrap.innerHTML = '<div class="progress-empty">No sessions logged yet.</div>';
    progressSummary.innerHTML = '';
    progressSessionList.innerHTML = '';
    return;
  }

  const earliestMonth = monthStartOf(allPoints[0].date);
  const latestMonth = monthStartOf(allPoints[allPoints.length - 1].date);
  progressPageMonth = followNewest(progressPageMonth, progressNewestSeen, latestMonth);
  progressNewestSeen = latestMonth.getTime();

  const points = pointsInMonth(allPoints, progressPageMonth);

  progressPeriodNav.style.display = 'flex';
  progressPeriodLabel.textContent = monthLabelFull(progressPageMonth);
  progressPeriodPrev.disabled = progressPageMonth <= earliestMonth;
  progressPeriodNext.disabled = progressPageMonth >= latestMonth;

  if(points.length === 0){
    progressChartWrap.innerHTML = '<div class="progress-empty">No sessions logged this month.</div>';
    progressSummary.innerHTML = '';
    progressSessionList.innerHTML = '';
    return;
  }

  progressChartWrap.innerHTML = renderProgressChartSvg(points);
  progressSummary.innerHTML = renderProgressSummaryHtml(points);
  renderProgressSessionList(points, progressSessionList);
}

progressPeriodPrev.addEventListener('click', () => {
  progressPageMonth = addMonths(progressPageMonth, -1);
  renderProgressForExercise(progressExerciseSelect.value);
});
progressPeriodNext.addEventListener('click', () => {
  progressPageMonth = addMonths(progressPageMonth, 1);
  renderProgressForExercise(progressExerciseSelect.value);
});

function renderProgress(){
  renderMuscleProgress();
  const trendable = getTrendableExercises();
  const prevSelected = progressExerciseSelect.value;

  if(trendable.length === 0){
    progressExerciseSelect.style.display = 'none';
    progressLegend.style.display = 'none';
    progressPeriodNav.style.display = 'none';
    progressChartWrap.innerHTML = '<div class="progress-empty">Log the same exercise at least twice to see a progress trend here.</div>';
    progressSummary.innerHTML = '';
    progressSessionList.innerHTML = '';
    return;
  }

  progressExerciseSelect.style.display = 'block';
  progressLegend.style.display = 'flex';
  progressExerciseSelect.innerHTML = '';
  trendable.forEach(name => {
    const opt = document.createElement('option');
    opt.value = name; opt.textContent = name;
    progressExerciseSelect.appendChild(opt);
  });

  const selected = trendable.includes(prevSelected) ? prevSelected : trendable[0];
  progressExerciseSelect.value = selected;
  renderProgressForExercise(selected);
}
progressExerciseSelect.addEventListener('change', (e) => renderProgressForExercise(e.target.value));

// ---------- Muscle-group weekly load (inside Progress) ----------
// Answers "which muscle groups did I train this week, and is the load on
// each going up?" Each exercise's volume (same computeSetVolume math as
// everything else) is credited to its muscle group; a group is compared
// against its own load in the immediately preceding calendar week
// (Monday-start, same as Attendance/History). A group with nothing logged
// the week before is marked "New" rather than given a made-up percentage.
// Derived purely from history, so there's nothing to sync or restore.
const musclePeriodNav = document.getElementById('musclePeriodNav');
const musclePeriodLabel = document.getElementById('musclePeriodLabel');
const musclePeriodPrev = document.getElementById('musclePeriodPrev');
const musclePeriodNext = document.getElementById('musclePeriodNext');
const muscleSummary = document.getElementById('muscleSummary');
const muscleList = document.getElementById('muscleList');
const muscleLegend = document.getElementById('muscleLegend');

let musclePageWeek = null;
let muscleNewestSeen = null;

function addDays(date, n){
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
}

// Older workouts (logged before muscle groups existed, or without one
// picked) have no group of their own. Rather than dumping them all under
// "No group", resolve each exercise name to the group it's been given
// anywhere else — newest history entry first, then the remembered-exercise
// list. Read-only: nothing stored is changed.
function buildMuscleLookup(){
  const lookup = new Map();
  history.forEach(entry => entry.exercises.forEach(ex => {
    const key = ex.name.trim().toLowerCase();
    if(ex.muscle && !lookup.has(key)) lookup.set(key, ex.muscle);
  }));
  exerciseDict.forEach(e => {
    const key = e.name.trim().toLowerCase();
    if(e.muscle && !lookup.has(key)) lookup.set(key, e.muscle);
  });
  return lookup;
}

function getMuscleLoadsForWeek(weekStart, lookup = buildMuscleLookup()){
  const end = addDays(weekStart, 7);
  const loads = new Map();
  history.forEach(entry => {
    const d = new Date(entry.date);
    if(d < weekStart || d >= end) return;
    entry.exercises.forEach(ex => {
      const load = computeSetVolume(ex.sets, ex.bodyweight);
      if(load <= 0) return;
      const group = ex.muscle || lookup.get(ex.name.trim().toLowerCase()) || 'No group';
      loads.set(group, (loads.get(group) || 0) + load);
    });
  });
  return loads;
}

function trendStatus(curr, prev){
  if(!(prev > 0)) return { status: null, diffPct: null };
  const diffPct = ((curr - prev) / prev) * 100;
  return { status: Math.abs(diffPct) < 2 ? 'stable' : (diffPct > 0 ? 'improved' : 'declined'), diffPct };
}

function renderMuscleProgress(){
  if(history.length === 0){
    musclePeriodNav.style.display = 'none';
    muscleLegend.style.display = 'none';
    muscleSummary.innerHTML = '';
    muscleList.innerHTML = '<div class="progress-empty">Log a workout with a muscle group to see your weekly load by muscle.</div>';
    return;
  }

  const newestWeek = weekStartOf(history.reduce((a, h) => new Date(h.date) > new Date(a.date) ? h : a).date);
  const earliestWeek = weekStartOf(history.reduce((a, h) => new Date(h.date) < new Date(a.date) ? h : a).date);
  musclePageWeek = followNewest(musclePageWeek, muscleNewestSeen, newestWeek);
  muscleNewestSeen = newestWeek.getTime();

  musclePeriodNav.style.display = 'flex';
  musclePeriodLabel.textContent = weekRangeLabel(musclePageWeek);
  musclePeriodPrev.disabled = musclePageWeek <= earliestWeek;
  musclePeriodNext.disabled = musclePageWeek >= newestWeek;

  const lookup = buildMuscleLookup();
  const loads = getMuscleLoadsForWeek(musclePageWeek, lookup);
  const prevLoads = getMuscleLoadsForWeek(addDays(musclePageWeek, -7), lookup);
  muscleList.innerHTML = '';

  if(loads.size === 0){
    muscleLegend.style.display = 'none';
    muscleSummary.innerHTML = '';
    muscleList.innerHTML = '<div class="progress-empty">No muscle groups trained this week.</div>';
    return;
  }
  muscleLegend.style.display = 'flex';

  const unit = getWeightUnit();
  const rows = [...loads.entries()].map(([group, load]) => ({ group, load, ...trendStatus(load, prevLoads.get(group)) }))
    .sort((a, b) => b.load - a.load);
  const maxLoad = rows[0].load;

  const total = rows.reduce((s, r) => s + r.load, 0);
  const prevTotal = [...prevLoads.values()].reduce((s, v) => s + v, 0);
  const totalTrend = trendStatus(total, prevTotal);
  let summary = `${formatCompactLoad(total)} ${unit} across ${rows.length} muscle group${rows.length === 1 ? '' : 's'}`;
  if(totalTrend.status){
    const cls = totalTrend.status === 'improved' ? 'trend-up' : totalTrend.status === 'declined' ? 'trend-down' : 'trend-flat';
    const arrow = totalTrend.status === 'improved' ? '↑' : totalTrend.status === 'declined' ? '↓' : '→';
    summary = `<span class="${cls}">${arrow}</span> ` + summary + (totalTrend.status === 'stable' ? ' · about the same as last week' : ` · ${Math.abs(Math.round(totalTrend.diffPct))}% ${totalTrend.status === 'improved' ? 'up' : 'down'} vs last week`);
  }
  muscleSummary.innerHTML = summary;

  rows.forEach(r => {
    const row = document.createElement('div');
    row.className = 'muscle-row';

    const top = document.createElement('div');
    top.className = 'muscle-row-top';
    const name = document.createElement('span');
    name.className = 'muscle-name'; name.textContent = r.group;
    const loadSpan = document.createElement('span');
    loadSpan.className = 'muscle-load'; loadSpan.textContent = `${formatCompactLoad(r.load)} ${unit}`;
    const badge = document.createElement('span');
    if(r.status){
      badge.className = 'progress-session-badge ' + r.status;
      const pct = Math.abs(Math.round(r.diffPct));
      badge.textContent = r.status === 'improved' ? `↑ ${pct}%` : r.status === 'declined' ? `↓ ${pct}%` : '→ Stable';
    } else {
      badge.className = 'progress-session-badge';
      badge.textContent = 'New';
    }
    top.appendChild(name); top.appendChild(loadSpan); top.appendChild(badge);

    const track = document.createElement('div');
    track.className = 'muscle-bar-track';
    const fill = document.createElement('div');
    fill.className = 'muscle-bar-fill';
    fill.style.width = Math.max(3, (r.load / maxLoad) * 100) + '%';
    fill.style.background = TREND_COLOR[r.status] || TREND_COLOR.none;
    track.appendChild(fill);

    row.appendChild(top); row.appendChild(track);
    muscleList.appendChild(row);
  });
}

musclePeriodPrev.addEventListener('click', () => { musclePageWeek = addDays(musclePageWeek, -7); renderMuscleProgress(); });
musclePeriodNext.addEventListener('click', () => { musclePageWeek = addDays(musclePageWeek, 7); renderMuscleProgress(); });

// ---------- Attendance (weekly & monthly load + attendance tracking) ----------
// Deliberately independent of the per-exercise Progress feature above: its
// own data aggregation, its own charts, its own Sheet tabs, its own trend
// classification. Progress answers "am I getting stronger at this exercise";
// this answers "how consistently am I showing up, and how much total work
// am I doing, week to week / month to month" — different questions, so nothing
// here reads or writes Progress's state, and vice versa. It reuses only the
// shared TREND_COLOR / CHART_INK style palette and computeSetVolume (pure
// arithmetic, not feature state) so the visual language stays consistent.

function totalLoadForEntry(entry){
  return entry.exercises.reduce((sum, ex) => sum + computeSetVolume(ex.sets, ex.bodyweight), 0);
}

// Monday-start week boundary — matches the calendar's own M T W T F S S layout.
function weekStartOf(date){
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}
function weekEndOf(weekStart){
  const d = new Date(weekStart);
  d.setDate(d.getDate() + 6);
  return d;
}
function weekRangeLabel(weekStart){
  const end = weekEndOf(weekStart);
  const fmt = (dt) => dt.toLocaleDateString(undefined, { month:'short', day:'numeric' });
  return `${fmt(weekStart)} – ${fmt(end)}`;
}

function monthStartOf(date){
  const d = new Date(date);
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function monthLabel(monthStart){
  return monthStart.toLocaleDateString(undefined, { month:'short', year:'numeric' });
}
function daysInMonth(monthStart){
  return new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0).getDate();
}
function addMonths(monthStart, n){
  return new Date(monthStart.getFullYear(), monthStart.getMonth() + n, 1);
}
function monthLabelFull(monthStart){
  return monthStart.toLocaleDateString(undefined, { month:'long', year:'numeric' });
}

function getWeeklyAggregates(){
  const map = new Map();
  history.forEach(entry => {
    const ws = weekStartOf(entry.date);
    const key = dateKey(ws);
    if(!map.has(key)) map.set(key, { periodStart: ws, days: new Set(), load: 0 });
    const agg = map.get(key);
    agg.days.add(dateKey(new Date(entry.date)));
    agg.load += totalLoadForEntry(entry);
  });
  return [...map.values()]
    .map(agg => ({
      periodStart: agg.periodStart,
      label: weekRangeLabel(agg.periodStart),
      attendance: agg.days.size,
      possibleDays: 7,
      load: agg.load
    }))
    .sort((a, b) => a.periodStart - b.periodStart);
}

function getMonthlyAggregates(){
  const map = new Map();
  history.forEach(entry => {
    const ms = monthStartOf(entry.date);
    const key = dateKey(ms);
    if(!map.has(key)) map.set(key, { periodStart: ms, days: new Set(), load: 0 });
    const agg = map.get(key);
    agg.days.add(dateKey(new Date(entry.date)));
    agg.load += totalLoadForEntry(entry);
  });
  return [...map.values()]
    .map(agg => ({
      periodStart: agg.periodStart,
      label: monthLabel(agg.periodStart),
      attendance: agg.days.size,
      possibleDays: daysInMonth(agg.periodStart),
      load: agg.load
    }))
    .sort((a, b) => a.periodStart - b.periodStart);
}

function yearStartOf(date){
  const d = new Date(date);
  return new Date(d.getFullYear(), 0, 1);
}
function yearLabel(yearStart){
  return String(yearStart.getFullYear());
}
function daysInYear(yearStart){
  const y = yearStart.getFullYear();
  return ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0) ? 366 : 365;
}

function getYearlyAggregates(){
  const map = new Map();
  history.forEach(entry => {
    const ys = yearStartOf(entry.date);
    const key = dateKey(ys);
    if(!map.has(key)) map.set(key, { periodStart: ys, days: new Set(), load: 0 });
    const agg = map.get(key);
    agg.days.add(dateKey(new Date(entry.date)));
    agg.load += totalLoadForEntry(entry);
  });
  return [...map.values()]
    .map(agg => ({
      periodStart: agg.periodStart,
      label: yearLabel(agg.periodStart),
      attendance: agg.days.size,
      possibleDays: daysInYear(agg.periodStart),
      load: agg.load
    }))
    .sort((a, b) => a.periodStart - b.periodStart);
}

// Load compares by percent change (same ±2% "stable" band as Progress, for a
// consistent meaning of "stable" app-wide) — attendance compares by plain
// day-count delta, since "2% more days" isn't a meaningful idea at this scale.
function attachLoadTrend(points){
  return points.map((p, i) => {
    if(i === 0) return { ...p, loadStatus:null, loadDiffPct:null };
    const prev = points[i - 1];
    const diffPct = prev.load === 0 ? (p.load > 0 ? 100 : 0) : ((p.load - prev.load) / prev.load) * 100;
    const loadStatus = Math.abs(diffPct) < 2 ? 'stable' : (diffPct > 0 ? 'improved' : 'declined');
    return { ...p, loadStatus, loadDiffPct: diffPct };
  });
}
function attachAttendanceTrend(points){
  return points.map((p, i) => {
    if(i === 0) return { ...p, attStatus:null };
    const prev = points[i - 1];
    const attStatus = p.attendance > prev.attendance ? 'improved' : p.attendance === prev.attendance ? 'stable' : 'declined';
    return { ...p, attStatus };
  });
}

function renderLoadLineSvg(points){
  const W = 320, H = 150, padL = 34, padR = 22, padT = 14, padB = 24;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const values = points.map(p => p.load);
  const minV = Math.min(0, ...values);
  const niceMax = Math.ceil(Math.max(...values, 1) / 100) * 100;
  const xFor = i => points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;
  const yFor = v => padT + plotH - ((v - minV) / ((niceMax - minV) || 1)) * plotH;

  let svg = '';
  for(let s = 0; s <= 3; s++){
    const v = minV + (niceMax - minV) * (s / 3), y = yFor(v);
    svg += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="${CHART_INK.line}" stroke-width="1"/>`;
    svg += `<text x="${padL - 6}" y="${y + 3}" text-anchor="end" font-size="9" fill="${CHART_INK.muted}" font-family="ui-monospace,monospace">${formatCompactLoad(v)}</text>`;
  }
  for(let i = 1; i < points.length; i++){
    const x1 = xFor(i - 1), y1 = yFor(points[i - 1].load), x2 = xFor(i), y2 = yFor(points[i].load);
    svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${TREND_COLOR[points[i].loadStatus] || TREND_COLOR.none}" stroke-width="2" stroke-linecap="round"/>`;
  }
  points.forEach((p, i) => {
    const x = xFor(i), y = yFor(p.load), color = TREND_COLOR[p.loadStatus] || TREND_COLOR.none;
    svg += `<circle cx="${x}" cy="${y}" r="5" fill="${color}" stroke="${CHART_INK.ring}" stroke-width="2"/>`;
  });
  const last = points[points.length - 1];
  const lx = xFor(points.length - 1), ly = yFor(last.load);
  const above = ly > padT + 14;
  svg += `<text x="${lx}" y="${above ? ly - 10 : ly + 18}" text-anchor="middle" font-size="11" font-weight="700" fill="${CHART_INK.text}" font-family="ui-monospace,monospace">${formatCompactLoad(last.load)}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="attendance-chart" role="img" aria-label="Total load trend">${svg}</svg>`;
}

function renderAttendanceBarSvg(points){
  const W = 320, H = 130, padL = 24, padR = 14, padT = 16, padB = 22;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const maxPossible = Math.max(...points.map(p => p.possibleDays));
  const barSlot = plotW / points.length;
  const barW = Math.min(22, barSlot * 0.55);
  const baseY = padT + plotH;
  const yFor = v => padT + plotH - (v / maxPossible) * plotH;

  let svg = '';
  const topY = yFor(maxPossible);
  svg += `<line x1="${padL}" y1="${topY}" x2="${W - padR}" y2="${topY}" stroke="${CHART_INK.line}" stroke-width="1" stroke-dasharray="2,3"/>`;
  svg += `<text x="${padL}" y="${topY - 4}" font-size="9" fill="${CHART_INK.muted}" font-family="ui-monospace,monospace">${maxPossible}</text>`;
  svg += `<line x1="${padL}" y1="${baseY}" x2="${W - padR}" y2="${baseY}" stroke="${CHART_INK.line}" stroke-width="1"/>`;

  points.forEach((p, i) => {
    const cx = padL + barSlot * i + barSlot / 2;
    const barY = yFor(p.attendance);
    const barH = Math.max(baseY - barY, 1);
    const color = TREND_COLOR[p.attStatus] || TREND_COLOR.none;
    svg += `<rect x="${cx - barW / 2}" y="${barY}" width="${barW}" height="${barH}" rx="4" fill="${color}"/>`;
    svg += `<text x="${cx}" y="${barY - 5}" text-anchor="middle" font-size="10" font-weight="700" fill="${CHART_INK.text}" font-family="ui-monospace,monospace">${p.attendance}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" class="attendance-chart" role="img" aria-label="Days attended per period">${svg}</svg>`;
}

const attendanceTabs = document.getElementById('attendanceTabs');
const attendanceLoadChartWrap = document.getElementById('attendanceLoadChartWrap');
const attendanceDaysChartWrap = document.getElementById('attendanceDaysChartWrap');
const attendanceSummary = document.getElementById('attendanceSummary');
const attendanceList = document.getElementById('attendanceList');
const attendancePeriodNav = document.getElementById('attendancePeriodNav');
const attendancePeriodLabel = document.getElementById('attendancePeriodLabel');
const attendancePeriodPrev = document.getElementById('attendancePeriodPrev');
const attendancePeriodNext = document.getElementById('attendancePeriodNext');

let attendancePeriod = 'week';

// Weekly pages a fixed 4-week chunk at a time with left/right arrows — no
// growing list. Offset 0 is the most recent 4 weeks, offset 1 the 4 before
// that, and so on. Monthly pages a calendar-aligned half-year at a time
// (Jan–Jun / Jul–Dec), same reasoning: a fixed, small page keeps the bars
// readable no matter how long you've been logging, and arrows replace
// "Load older" entirely for both. Yearly keeps the original simple "last 5,
// Load older reveals 5 more" list — years accumulate slowly enough that it
// never gets crowded the way weeks/months did.
//
// In every case, trend badges (Improved/Stable/Declined) are computed
// against the FULL chronological history first (attachLoadTrend /
// attachAttendanceTrend below), then the result is filtered down to the
// current page — so a period's trend still correctly reflects the real
// previous period even when that earlier period isn't the one on screen.
let weekPageOffset = 0;
let monthPageHalf = null;
let yearVisibleCount = null;

function weekPageChunk(allPoints, offset){
  const size = 4;
  const end = Math.max(0, Math.min(allPoints.length, allPoints.length - offset * size));
  const start = Math.max(0, end - size);
  return allPoints.slice(start, end);
}
function weekPageLabel(points){
  if(points.length === 0) return '';
  const fmt = (dt) => dt.toLocaleDateString(undefined, { month:'short', day:'numeric' });
  return `${fmt(points[0].periodStart)} – ${fmt(weekEndOf(points[points.length - 1].periodStart))}`;
}

function halfYearOf(date){
  const d = new Date(date);
  return { year: d.getFullYear(), half: d.getMonth() < 6 ? 1 : 2 };
}
function halfYearStart(h){ return new Date(h.year, h.half === 1 ? 0 : 6, 1); }
function halfYearEndExclusive(h){ return new Date(h.year, h.half === 1 ? 6 : 12, 1); }
function halfYearLabel(h){ return (h.half === 1 ? 'Jan – Jun ' : 'Jul – Dec ') + h.year; }
function prevHalfYear(h){ return h.half === 1 ? { year: h.year - 1, half: 2 } : { year: h.year, half: 1 }; }
function nextHalfYear(h){ return h.half === 1 ? { year: h.year, half: 2 } : { year: h.year + 1, half: 1 }; }
function halfYearIsBefore(a, b){ return a.year < b.year || (a.year === b.year && a.half < b.half); }
function pointsInHalfYear(points, h){
  const start = halfYearStart(h), end = halfYearEndExclusive(h);
  return points.filter(p => p.periodStart >= start && p.periodStart < end);
}

function renderAttendanceSummary(points, periodWord){
  const last = points[points.length - 1];
  const unit = getWeightUnit();
  if(!last.loadStatus){
    return `First ${periodWord} logged — ${last.attendance}/${last.possibleDays} days, ${formatCompactLoad(last.load)} ${unit} total load.`;
  }
  const loadCls = last.loadStatus === 'improved' ? 'trend-up' : last.loadStatus === 'declined' ? 'trend-down' : 'trend-flat';
  const loadArrow = last.loadStatus === 'improved' ? '↑' : last.loadStatus === 'declined' ? '↓' : '→';
  const loadPct = Math.abs(Math.round(last.loadDiffPct));
  const loadWords = last.loadStatus === 'stable'
    ? `about the same load as last ${periodWord}`
    : `${last.loadStatus === 'improved' ? 'up' : 'down'} ${loadPct}% load vs last ${periodWord}`;
  const attWords = last.attStatus === 'improved' ? 'up on attendance' : last.attStatus === 'declined' ? 'down on attendance' : 'same attendance';
  return `<span class="${loadCls}">${loadArrow}</span> ${loadWords} · ${attWords} (${last.attendance}/${last.possibleDays} days)`;
}

function renderAttendanceRows(points){
  attendanceList.innerHTML = '';
  const unit = getWeightUnit();
  [...points].reverse().forEach(p => {
    const row = document.createElement('div');
    row.className = 'attendance-row';

    const top = document.createElement('div');
    top.className = 'attendance-row-top';
    const periodSpan = document.createElement('span');
    periodSpan.className = 'attendance-period';
    periodSpan.textContent = p.label;
    const daysBadge = document.createElement('span');
    daysBadge.className = 'attendance-days-badge' + (p.attStatus ? ' ' + p.attStatus : '');
    daysBadge.textContent = `${p.attendance}/${p.possibleDays} days`;
    top.appendChild(periodSpan); top.appendChild(daysBadge);

    const bottom = document.createElement('div');
    bottom.className = 'attendance-row-bottom';
    const loadSpan = document.createElement('span');
    loadSpan.className = 'attendance-load-value';
    loadSpan.textContent = formatCompactLoad(p.load) + ' ' + unit + ' load';
    const loadBadge = document.createElement('span');
    if(p.loadStatus){
      loadBadge.className = 'progress-session-badge ' + p.loadStatus;
      loadBadge.textContent = p.loadStatus === 'improved' ? '↑ Improved' : p.loadStatus === 'declined' ? '↓ Declined' : '→ Stable';
    } else {
      loadBadge.className = 'progress-session-badge';
      loadBadge.textContent = 'First';
    }
    bottom.appendChild(loadSpan); bottom.appendChild(loadBadge);

    row.appendChild(top); row.appendChild(bottom);
    attendanceList.appendChild(row);
  });
}

function renderAttendanceEmpty(message){
  attendanceLoadChartWrap.innerHTML = `<div class="attendance-empty">${message}</div>`;
  attendanceDaysChartWrap.innerHTML = '';
  attendanceSummary.innerHTML = '';
  attendanceList.innerHTML = '';
}

function renderAttendance(){
  if(attendancePeriod === 'week'){
    const allPoints = attachAttendanceTrend(attachLoadTrend(getWeeklyAggregates()));
    if(allPoints.length === 0){
      attendancePeriodNav.style.display = 'none';
      renderAttendanceEmpty('Log a workout to start tracking attendance and load.');
      return;
    }
    const maxOffset = Math.max(0, Math.ceil(allPoints.length / 4) - 1);
    weekPageOffset = Math.min(Math.max(weekPageOffset, 0), maxOffset);
    const points = weekPageChunk(allPoints, weekPageOffset);

    attendancePeriodNav.style.display = 'flex';
    attendancePeriodLabel.textContent = weekPageLabel(points);
    attendancePeriodPrev.disabled = weekPageOffset >= maxOffset;
    attendancePeriodNext.disabled = weekPageOffset <= 0;

    if(points.length === 0){ renderAttendanceEmpty('No workouts logged in this period.'); return; }
    attendanceLoadChartWrap.innerHTML = renderLoadLineSvg(points);
    attendanceDaysChartWrap.innerHTML = renderAttendanceBarSvg(points);
    attendanceSummary.innerHTML = renderAttendanceSummary(points, 'week');
    renderAttendanceRows(points);
    return;
  }

  if(attendancePeriod === 'month'){
    const allPoints = attachAttendanceTrend(attachLoadTrend(getMonthlyAggregates()));
    if(allPoints.length === 0){
      attendancePeriodNav.style.display = 'none';
      renderAttendanceEmpty('Log a workout to start tracking attendance and load.');
      return;
    }
    if(!monthPageHalf) monthPageHalf = halfYearOf(new Date());
    const todayHalf = halfYearOf(new Date());
    const points = pointsInHalfYear(allPoints, monthPageHalf);

    attendancePeriodNav.style.display = 'flex';
    attendancePeriodLabel.textContent = halfYearLabel(monthPageHalf);
    attendancePeriodPrev.disabled = !allPoints.some(p => p.periodStart < halfYearStart(monthPageHalf));
    attendancePeriodNext.disabled = !halfYearIsBefore(monthPageHalf, todayHalf);

    if(points.length === 0){ renderAttendanceEmpty('No workouts logged in this period.'); return; }
    attendanceLoadChartWrap.innerHTML = renderLoadLineSvg(points);
    attendanceDaysChartWrap.innerHTML = renderAttendanceBarSvg(points);
    attendanceSummary.innerHTML = renderAttendanceSummary(points, 'month');
    renderAttendanceRows(points);
    return;
  }

  // Yearly — small, simple "last 5 + Load older" list, no arrow pager.
  attendancePeriodNav.style.display = 'none';
  const allPoints = attachAttendanceTrend(attachLoadTrend(getYearlyAggregates()));
  if(allPoints.length === 0){
    renderAttendanceEmpty('Log a workout to start tracking attendance and load.');
    return;
  }
  const visibleCount = Math.min(yearVisibleCount || 5, allPoints.length);
  const points = allPoints.slice(-visibleCount);
  const hasOlder = points.length < allPoints.length;

  attendanceLoadChartWrap.innerHTML = renderLoadLineSvg(points);
  attendanceDaysChartWrap.innerHTML = renderAttendanceBarSvg(points);
  attendanceSummary.innerHTML = renderAttendanceSummary(points, 'year');
  renderAttendanceRows(points);

  if(hasOlder){
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'load-older-btn';
    btn.textContent = 'Load older years';
    btn.addEventListener('click', () => {
      yearVisibleCount = Math.min(visibleCount + 5, allPoints.length);
      renderAttendance();
    });
    attendanceList.appendChild(btn);
  }
}

attendancePeriodPrev.addEventListener('click', () => {
  if(attendancePeriod === 'week'){ weekPageOffset += 1; }
  else if(attendancePeriod === 'month'){ monthPageHalf = prevHalfYear(monthPageHalf); }
  renderAttendance();
});
attendancePeriodNext.addEventListener('click', () => {
  if(attendancePeriod === 'week'){ weekPageOffset = Math.max(0, weekPageOffset - 1); }
  else if(attendancePeriod === 'month'){ monthPageHalf = nextHalfYear(monthPageHalf); }
  renderAttendance();
});

attendanceTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('.attendance-tab');
  if(!btn) return;
  attendancePeriod = btn.dataset.period;
  [...attendanceTabs.children].forEach(b => b.classList.toggle('active', b === btn));
  renderAttendance();
});

// ---------- Body Weight ----------
// Deliberately separate from workout Progress/Attendance above: its own
// data (bodyweightLog, not history), its own storage key, its own chart.
// Colors are intentionally neutral (no green="improved"/red="declined" the
// way Progress uses) — for body weight, up or down isn't inherently good
// or bad, it depends entirely on what the person is trying to do, so the
// UI only ever says "up"/"down"/"stable", never implies a value judgment.
const bwToggleBtn = document.getElementById('bwToggleBtn');
const bwLogForm = document.getElementById('bwLogForm');
const bwDateInput = document.getElementById('bwDateInput');
const bwWeightInput = document.getElementById('bwWeightInput');
const bwSaveBtn = document.getElementById('bwSaveBtn');
const bwChartWrap = document.getElementById('bwChartWrap');
const bwSummary = document.getElementById('bwSummary');
const bwEmptyNote = document.getElementById('bwEmptyNote');
const bwLogList = document.getElementById('bwLogList');

const BW_COLOR = '#4da8ff'; // single neutral color for the line/dots, regardless of trend direction

bwToggleBtn.addEventListener('click', () => {
  const isOpen = bwLogForm.style.display !== 'none';
  if(isOpen){
    bwLogForm.style.display = 'none';
    bwToggleBtn.textContent = '+ Log Weight';
  } else {
    bwLogForm.style.display = 'block';
    bwToggleBtn.textContent = '✕ Cancel';
    bwDateInput.value = dateKey(new Date());
    const todayEntry = bodyweightLog.find(e => dateKey(new Date(e.date)) === dateKey(new Date()));
    bwWeightInput.value = todayEntry ? todayEntry.weight : '';
    bwWeightInput.focus();
  }
});

// Picking another date shows that date's weight (or nothing), never today's.
bwDateInput.addEventListener('change', () => {
  const found = bodyweightLog.find(e => dateKey(new Date(e.date)) === bwDateInput.value);
  bwWeightInput.value = found ? found.weight : '';
});

async function deleteBodyweightEntry(entry){
  const key = dateKey(new Date(entry.date));
  const label = new Date(entry.date).toLocaleDateString(undefined, { month:'short', day:'numeric', year:'numeric' });
  const ok = await confirmDialog({ title: 'Delete weight entry?', message: `The weight logged for ${label} will be removed.`, confirmLabel: 'Delete' });
  if(!ok) return;
  bodyweightLog = bodyweightLog.filter(e => dateKey(new Date(e.date)) !== key);
  saveBodyweightLog();
  saveList(K_BW_DELETED, loadList(K_BW_DELETED).filter(k => k !== key).concat(key));
  renderBodyweight();
  syncAll(false);
}

bwSaveBtn.addEventListener('click', () => {
  const weight = parseFloat(bwWeightInput.value);
  if(!bwDateInput.value || !(weight > 0)){ alert('Enter a date and a weight greater than 0.'); return; }
  const key = bwDateInput.value; // yyyy-mm-dd, already a dateKey-shaped string
  const existing = bodyweightLog.find(e => dateKey(new Date(e.date)) === key);
  if(existing){
    existing.weight = weight;
  } else {
    const [y, m, d] = key.split('-').map(Number);
    bodyweightLog.push({ id: uid(), date: new Date(y, m - 1, d, 12).toISOString(), weight });
  }
  saveBodyweightLog();
  saveList(K_BW_DELETED, loadList(K_BW_DELETED).filter(k => k !== key)); // logged again on purpose
  bwLogForm.style.display = 'none';
  bwToggleBtn.textContent = '+ Log Weight';
  renderBodyweight();
  syncAll(false); // best-effort background sync, same as saving a workout
});

// Chronological (oldest-first) trend, mirroring getExerciseTrend's shape —
// each point tagged with its status vs. the immediately previous log, using
// the same ±2% "stable" band as Progress/Attendance for a consistent
// meaning of "stable" app-wide.
function getBodyweightTrend(){
  const points = [...bodyweightLog].sort((a, b) => new Date(a.date) - new Date(b.date));
  return points.map((p, i) => {
    if(i === 0) return { ...p, status: null, diffPct: null };
    const prev = points[i - 1];
    const diffPct = prev.weight === 0 ? 0 : ((p.weight - prev.weight) / prev.weight) * 100;
    const status = Math.abs(diffPct) < 2 ? 'stable' : (diffPct > 0 ? 'up' : 'down');
    return { ...p, status, diffPct };
  });
}

function renderBodyweightChartSvg(points){
  const W = 320, H = 176, padL = 34, padR = 22, padT = 16, padB = 26;
  const plotW = W - padL - padR, plotH = H - padT - padB;

  const weights = points.map(p => p.weight);
  const minV = Math.min(...weights);
  const maxV = Math.max(...weights);
  const pad = (maxV - minV) * 0.15 || Math.max(maxV * 0.05, 1);
  const loV = Math.max(0, minV - pad), hiV = maxV + pad;

  const xFor = (i) => points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;
  const yFor = (v) => padT + plotH - ((v - loV) / ((hiV - loV) || 1)) * plotH;

  let svg = '';
  const steps = 4;
  for(let s = 0; s <= steps; s++){
    const v = loV + (hiV - loV) * (s / steps);
    const y = yFor(v);
    svg += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="${CHART_INK.line}" stroke-width="1"/>`;
    svg += `<text x="${padL - 6}" y="${y + 3}" text-anchor="end" font-size="9" fill="${CHART_INK.muted}" font-family="ui-monospace,monospace">${v.toFixed(1)}</text>`;
  }

  for(let i = 1; i < points.length; i++){
    const x1 = xFor(i - 1), y1 = yFor(points[i - 1].weight), x2 = xFor(i), y2 = yFor(points[i].weight);
    svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${BW_COLOR}" stroke-width="2" stroke-linecap="round"/>`;
  }

  const labelEvery = points.length <= 6 ? 1 : Math.ceil(points.length / 5);
  points.forEach((p, i) => {
    const x = xFor(i), y = yFor(p.weight);
    svg += `<circle cx="${x}" cy="${y}" r="5" fill="${BW_COLOR}" stroke="${CHART_INK.ring}" stroke-width="2"/>`;
    if(i === 0 || i === points.length - 1 || i % labelEvery === 0){
      const d = new Date(p.date);
      svg += `<text x="${x}" y="${H - 8}" text-anchor="middle" font-size="9" fill="${CHART_INK.muted}" font-family="ui-monospace,monospace">${d.getMonth()+1}/${d.getDate()}</text>`;
    }
  });

  const last = points[points.length - 1];
  const lx = xFor(points.length - 1), ly = yFor(last.weight);
  const labelAbove = ly > padT + 14;
  svg += `<text x="${lx}" y="${labelAbove ? ly - 10 : ly + 18}" text-anchor="middle" font-size="11" font-weight="700" fill="${CHART_INK.text}" font-family="ui-monospace,monospace">${last.weight.toFixed(1)}</text>`;

  return `<svg viewBox="0 0 ${W} ${H}" class="progress-chart" role="img" aria-label="Body weight trend over time">${svg}</svg>`;
}

function renderBodyweightSummaryHtml(points){
  const last = points[points.length - 1];
  const unit = getWeightUnit();
  if(!last.status){
    return `First logged weight — ${last.weight.toFixed(1)} ${unit}. Log it again to see a trend.`;
  }
  const diff = Math.abs(last.weight - points[points.length - 2].weight);
  if(last.status === 'stable'){
    return `<span class="bw-trend-value">→</span> About the same as last time (${last.weight.toFixed(1)} ${unit})`;
  }
  const arrow = last.status === 'up' ? '↑' : '↓';
  return `<span class="bw-trend-value">${arrow}</span> ${last.status} ${diff.toFixed(1)} ${unit} vs last time (${last.weight.toFixed(1)} ${unit})`;
}

function renderBodyweightList(points, container){
  container.innerHTML = '';
  [...points].reverse().forEach(p => {
    const row = document.createElement('div');
    row.className = 'progress-session-row';

    const dateSpan = document.createElement('span');
    dateSpan.className = 'progress-session-date';
    dateSpan.textContent = new Date(p.date).toLocaleDateString(undefined, { month:'short', day:'numeric' });

    const wSpan = document.createElement('span');
    wSpan.className = 'progress-session-volume';
    wSpan.textContent = p.weight.toFixed(1) + ' ' + getWeightUnit();

    const badge = document.createElement('span');
    badge.className = 'progress-session-badge';
    badge.textContent = p.status ? (p.status === 'up' ? '↑ Up' : p.status === 'down' ? '↓ Down' : '→ Stable') : 'First';

    const del = document.createElement('button');
    del.type = 'button'; del.className = 'bw-del-btn'; del.textContent = '✕';
    del.setAttribute('aria-label', 'Delete weight entry for ' + dateSpan.textContent);
    del.addEventListener('click', () => deleteBodyweightEntry(p));

    row.appendChild(dateSpan); row.appendChild(wSpan); row.appendChild(badge); row.appendChild(del);
    container.appendChild(row);
  });
}

function renderBodyweight(){
  const points = getBodyweightTrend();
  if(points.length === 0){
    bwChartWrap.innerHTML = '';
    bwSummary.innerHTML = '';
    bwEmptyNote.style.display = 'block';
    bwLogList.innerHTML = '';
    return;
  }
  bwEmptyNote.style.display = 'none';
  bwChartWrap.innerHTML = renderBodyweightChartSvg(points);
  bwSummary.innerHTML = renderBodyweightSummaryHtml(points);
  renderBodyweightList(points, bwLogList);
}

// ---------- Google sign-in + Sheets API sync ----------
const settingsToggle = document.getElementById('settingsToggle');
const settingsPanel = document.getElementById('settingsPanel');
const brandGreeting = document.getElementById('brandGreeting');
const nameWelcomeHint = document.getElementById('nameWelcomeHint');
const displayNameInput = document.getElementById('displayNameInput');
const displayNameSave = document.getElementById('displayNameSave');
const signedOutBlock = document.getElementById('signedOutBlock');
const signedInBlock = document.getElementById('signedInBlock');
const clientIdInput = document.getElementById('clientIdInput');
const clientIdSave = document.getElementById('clientIdSave');
const signInBtn = document.getElementById('signInBtn');
const signInBtnLabel = document.getElementById('signInBtnLabel');
const reconnectBtn = document.getElementById('reconnectBtn');
const accountSub = document.getElementById('accountSub');
const signOutBtn = document.getElementById('signOutBtn');
const accountAvatar = document.getElementById('accountAvatar');
const accountEmail = document.getElementById('accountEmail');
const sheetLink = document.getElementById('sheetLink');
const unitKgBtn = document.getElementById('unitKgBtn');
const unitLbBtn = document.getElementById('unitLbBtn');
const sheetSyncNow = document.getElementById('sheetSyncNow');
const restoreFromSheetBtn = document.getElementById('restoreFromSheetBtn');
const syncStatus = document.getElementById('syncStatus');
const syncStatusText = document.getElementById('syncStatusText');
const syncBadge = document.getElementById('syncBadge');

const SCOPES = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email';

let tokenClient = null;
let accessToken = null;
let tokenExpiry = 0;
let userEmail = localStorage.getItem(K_LAST_EMAIL) || null;
let userPicture = localStorage.getItem(K_USER_PICTURE) || null;
let spreadsheetId = null;
let sheetMetaCache = null; // { [tabTitle]: sheetId } for the current spreadsheet

// ---------- Session persistence ----------
// Signed in means "an account is linked on this device" (userEmail) and
// stays that way until the user taps Sign out — there is no timeout. The
// token-client OAuth flow used here (no backend, so no refresh token) only
// issues ~1hr access tokens, so the *connection* to Google has to be renewed
// now and then — which needs a popup, and browsers only allow that off a real
// tap. So renewal rides along with the user's next button tap (see the click
// listener below and renewConnection). Until then the account stays signed
// in, everything keeps working locally, and sync catches up on that tap.
function tokenLive(){
  return !!accessToken && Date.now() < tokenExpiry;
}
function persistToken(){
  if(accessToken){
    localStorage.setItem(K_ACCESS_TOKEN, accessToken);
    localStorage.setItem(K_TOKEN_EXPIRY, String(tokenExpiry));
  } else {
    localStorage.removeItem(K_ACCESS_TOKEN);
    localStorage.removeItem(K_TOKEN_EXPIRY);
  }
}
// An "Undo delete" still on screen belongs to the identity being left; the
// deletion itself stays queued with that identity's data.
function dropPendingUndo(){
  if(!pendingDelete) return;
  clearTimeout(pendingDelete.timeoutId);
  pendingDelete = null;
  hideToast();
}
function clearSession(){
  dropPendingUndo();
  accessToken = null; tokenExpiry = 0; userEmail = null; userPicture = null; spreadsheetId = null; sheetMetaCache = null;
  localStorage.removeItem(K_LAST_EMAIL);
  localStorage.removeItem(K_USER_PICTURE);
  localStorage.removeItem(K_ACCESS_TOKEN);
  localStorage.removeItem(K_TOKEN_EXPIRY);
  localStorage.removeItem(K_SESSION_STARTED);

  // Signing out returns this device to its own local-only
  // data — the signed-in account's workouts are archived first, so nothing
  // is lost, but they must not keep showing once nobody's signed in. Pure
  // data reset only; callers (the sign-out click) call
  // refreshAfterIdentitySwitch() themselves right after this.
  switchActiveIdentity(LOCAL_IDENTITY);
}

// Re-renders every view that depends on the active identity's data — call
// after any switchActiveIdentity() that happens once the UI is already up
// (not during the early session-restore check at script init, which is
// followed by the normal Init-section render pass anyway).
function refreshAfterIdentitySwitch(){
  editingEntryId = null; editDraft = null;
  historyPageWeek = null; musclePageWeek = null; progressPageMonth = null; progressPageMonthFor = null;
  weekPageOffset = 0; monthPageHalf = null;
  renderBodyweight();
  dayDetail.classList.remove('open'); // may be showing the other account's note
  displayNameInput.value = getDisplayName();
  renderBrandGreeting();
  renderExercises();
  renderHistory();
  renderCalendar();
  renderProgress();
  renderAttendance();
}

// Restore a still-valid token across reloads/relaunches — skips any
// reconnect when possible. The account itself is never signed out here.
localStorage.removeItem(K_SESSION_STARTED);
if(userEmail){
  const storedToken = localStorage.getItem(K_ACCESS_TOKEN);
  const storedExpiry = Number(localStorage.getItem(K_TOKEN_EXPIRY) || 0);
  if(storedToken && Date.now() < storedExpiry){
    accessToken = storedToken;
    tokenExpiry = storedExpiry;
  }
}

function setSyncStatus(kind, text){
  syncStatus.className = 'sync-status' + (kind ? ' ' + kind : '');
  syncStatusText.textContent = text;
}

function updateAuthUI(){
  const hasClientId = !!localStorage.getItem(K_CLIENT_ID);
  const signedIn = !!userEmail;

  signedOutBlock.style.display = signedIn ? 'none' : 'block';
  signedInBlock.style.display = signedIn ? 'block' : 'none';
  signInBtn.disabled = !hasClientId;
  signInBtnLabel.textContent = 'Sign in with Google';

  const live = tokenLive();
  reconnectBtn.style.display = signedIn && !live ? 'inline-block' : 'none';
  accountSub.textContent = signedIn && !live ? 'Signed in · sync paused' : 'Signed in';

  if(signedIn){
    accountEmail.textContent = userEmail;
    accountAvatar.src = userPicture || '';
    accountAvatar.style.visibility = userPicture ? 'visible' : 'hidden';
    if(spreadsheetId){
      sheetLink.href = 'https://docs.google.com/spreadsheets/d/' + spreadsheetId + '/edit';
      sheetLink.style.display = 'inline-block';
    } else {
      sheetLink.style.display = 'none';
    }
  }
  unitKgBtn.classList.toggle('active', getWeightUnit() === 'kg');
  unitLbBtn.classList.toggle('active', getWeightUnit() === 'lb');

  refreshSyncBadge();
}

function refreshSyncBadge(){
  const hasClientId = !!localStorage.getItem(K_CLIENT_ID);
  const signedIn = !!userEmail;
  syncBadge.classList.remove('connected','warn');
  if(!hasClientId){
    setSyncStatus('', 'Not configured — add a Google Client ID above.');
    return;
  }
  if(!signedIn){
    syncBadge.classList.add('warn');
    setSyncStatus('', 'Configured — tap "Sign in with Google" to connect your Sheet.');
    return;
  }
  if(!tokenLive()){
    syncBadge.classList.add('warn');
    const waiting = history.filter(h => !h.synced).length;
    setSyncStatus('', `Signed in · reconnecting to Google${waiting ? ` · ${waiting} waiting to sync` : ''} — your data is safe on this device.`);
    return;
  }
  syncBadge.classList.add('connected');
  const pending = history.filter(h => !h.synced).length;
  setSyncStatus('ok', pending > 0 ? `Signed in · ${pending} unsynced` : 'Signed in · all synced');
}

function initTokenClientIfReady(){
  const clientId = localStorage.getItem(K_CLIENT_ID);
  if(!clientId || !window.google || !google.accounts || !google.accounts.oauth2) return;
  tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: SCOPES,
    callback: () => {},
    // Fires when the popup is blocked/closed before any token comes back —
    // without it a blocked silent renewal would just hang forever.
    error_callback: (err) => { if(pendingTokenFail) pendingTokenFail(new Error((err && err.type) || 'popup_failed')); }
  });
  updateAuthUI();

  if(userEmail){
    if(!tokenLive()){
      // The stored token has expired (app was closed for a while). No popup
      // is possible without a tap; the account stays signed in and the first
      // button tap renews the connection and syncs.
    } else {
      // Import first, then upload. (This also resolves spreadsheetId, which
      // brings back the "Open Google Sheet" link after a reload.)
      ingestFromSheetQuietly().then(() => syncAll(false));
    }
  }
}

clientIdInput.value = localStorage.getItem(K_CLIENT_ID) || '';
clientIdSave.addEventListener('click', () => {
  const id = clientIdInput.value.trim();
  if(!id){ alert('Paste your Google Client ID first.'); return; }
  localStorage.setItem(K_CLIENT_ID, id);
  initTokenClientIfReady();
  setSyncStatus('ok', 'Client ID saved. Tap "Sign in with Google".');
});

signInBtn.addEventListener('click', () => {
  if(!tokenClient){ alert('Save a valid Google Client ID first.'); return; }
  tokenClient.callback = async (resp) => {
    if(resp.error){ setSyncStatus('err', 'Sign-in failed: ' + resp.error); return; }
    accessToken = resp.access_token;
    tokenExpiry = Date.now() + (resp.expires_in * 1000) - 60000;
    persistToken();
    await afterSignIn();
  };
  tokenClient.requestAccessToken({ prompt: 'consent' });
});

signOutBtn.addEventListener('click', () => {
  if(accessToken && window.google && google.accounts && google.accounts.oauth2){
    google.accounts.oauth2.revoke(accessToken, () => {});
  }
  clearSession();
  refreshAfterIdentitySwitch();
  updateAuthUI();
});

// Reconnects by itself, so there's no Reconnect button to hunt for: once the
// ~1hr token has lapsed, the next tap on any button renews it and syncs.
// Only button taps — never a tap into a text field, where a Google window
// would steal the keyboard mid-typing — and a failed attempt backs off for
// two minutes so it can't reappear on every tap.
const RENEW_RETRY_MS = 2 * 60 * 1000;
let lastRenewFailAt = 0;
document.addEventListener('click', (e) => {
  if(!userEmail || !tokenClient || tokenLive()) return;
  const btn = e.target.closest && e.target.closest('button');
  if(!btn || btn === signInBtn || btn === signOutBtn || btn === reconnectBtn) return;
  if(lastRenewFailAt && Date.now() - lastRenewFailAt < RENEW_RETRY_MS) return;
  renewConnection()
    .then(() => { lastRenewFailAt = 0; return ingestFromSheetQuietly().then(() => syncAll(false)); })
    .catch(() => { lastRenewFailAt = Date.now(); });
}, true); // capture: runs inside the tap itself, which the popup requires

reconnectBtn.addEventListener('click', () => {
  renewConnection().then(ingestFromSheetQuietly).then(() => syncAll(true)).catch(() => {
    setSyncStatus('err', "Couldn't reconnect to Google yet — check your connection and try again. Your data is safe on this device.");
  });
});

async function changeWeightUnit(unit){
  if(unit === getWeightUnit()) return;
  if(history.length || bodyweightLog.length){
    const ok = await confirmDialog({
      title: `Switch to ${unit.toUpperCase()}?`,
      message: `Numbers you've already saved are not converted. They will be shown as ${unit} exactly as you typed them.`,
      confirmLabel: 'Switch', danger: false
    });
    if(!ok) return;
  }
  localStorage.setItem(K_WEIGHT_UNIT, unit);
  updateAuthUI(); renderExercises(); renderHistory(); renderCalendar(); renderProgress(); renderAttendance(); renderBodyweight();
  if(userEmail && tokenLive()) syncWeightUnitToSheet(accessToken).catch(() => {});
}
unitKgBtn.addEventListener('click', () => changeWeightUnit('kg'));
unitLbBtn.addEventListener('click', () => changeWeightUnit('lb'));

// ---------- Display name (local, with best-effort sync to the Sheet) ----------
function renderBrandGreeting(){
  const name = getDisplayName();
  if(name){
    brandGreeting.textContent = `Hi, ${name}`;
    brandGreeting.classList.add('show');
  } else {
    brandGreeting.textContent = '';
    brandGreeting.classList.remove('show');
  }
  nameWelcomeHint.style.display = name ? 'none' : 'block';
}
displayNameInput.value = getDisplayName();
renderBrandGreeting();
if(!getDisplayName()) settingsPanel.classList.add('open'); // ask once, first time only

displayNameSave.addEventListener('click', () => {
  const name = displayNameInput.value.trim();
  if(!name){ alert('Enter your name first.'); return; }
  localStorage.setItem(K_DISPLAY_NAME, name);
  renderBrandGreeting();
  if(userEmail && accessToken) syncDisplayNameToSheet(accessToken).catch(() => {});
});

settingsToggle.addEventListener('click', () => {
  settingsPanel.classList.toggle('open');
});

async function afterSignIn(){
  try{
    const infoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers:{ Authorization: 'Bearer ' + accessToken } });
    if(!infoRes.ok) throw new Error('Could not read account info (' + infoRes.status + ')');
    const info = await infoRes.json();
    const newEmail = info.email;

    // Swaps the active local data to this account's own — archiving
    // whatever was active before (or merging it in, if it was unclaimed
    // local-only data) so this account's view can never end up mixed with
    // a different one's. See switchActiveIdentity for the exact rules.
    if(getActiveIdentity() !== newEmail){ dropPendingUndo(); spreadsheetId = null; sheetMetaCache = null; }
    switchActiveIdentity(newEmail);
    userEmail = newEmail;
    userPicture = info.picture || null;
    localStorage.setItem(K_LAST_EMAIL, userEmail);
    localStorage.setItem(K_USER_PICTURE, userPicture || '');
    refreshAfterIdentitySwitch();
    updateAuthUI();
    setSyncStatus('ok', 'Signed in. Preparing your Google Sheet…');
    await ensureSpreadsheet();

    // Convert any date tabs still in the old one-row-per-exercise format to
    // the current one-row-per-set format — automatic, every sign-in, so
    // nothing logged before this update stays behind in the old layout.
    // Awaited (not fire-and-forget) so it can't race the sync below into
    // migrating the same tab twice at once; best-effort per tab regardless,
    // so a single tab failing here never blocks the rest of sign-in.
    try{ await withSheetLock(() => migrateAllDateSheets(accessToken)); } catch(e){ /* retried next sign-in */ }

    // Adopt a display name automatically the first time this device signs
    // in: prefer whatever name is already saved in the Sheet (set from
    // another device), falling back to the Google account's own name.
    // Never overwrites a name already entered locally / already claimed.
    if(!getDisplayName()){
      const sheetName = await readDisplayNameFromSheet(accessToken).catch(() => null);
      const fallbackName = sheetName || info.name || '';
      if(fallbackName){
        localStorage.setItem(K_DISPLAY_NAME, fallbackName);
        displayNameInput.value = fallbackName;
        renderBrandGreeting();
      }
    } else {
      syncDisplayNameToSheet(accessToken).catch(() => {});
    }
    updateAuthUI();

    if(history.length === 0){
      // Nothing local for this identity at all yet — also adopt the weight
      // unit already used on the account, rather than leaving this device
      // on the "kg" default regardless of what was chosen elsewhere.
      const sheetUnit = await readWeightUnitFromSheet(accessToken).catch(() => null);
      if(sheetUnit){ localStorage.setItem(K_WEIGHT_UNIT, sheetUnit); updateAuthUI(); renderExercises(); }
    } else {
      syncWeightUnitToSheet(accessToken).catch(() => {});
    }

    // Always pull in whatever's already on this account's Sheet and show it
    // — not just on an account switch, so every sign-in lands on the full,
    // current picture. No confirmation step: the merge is additive (matches
    // by workout id / weight date), never destructive.
    setSyncStatus('ok', 'Fetching your data…');
    const restoredSummary = describeRestore(await restoreFromSheet());
    setSyncStatus('ok', restoredSummary ? `Loaded ${restoredSummary} from your Sheet.` : 'Signed in — up to date.');

    await syncAll(false); // also finishes any queued deletions
  } catch(err){
    setSyncStatus('err', isAuthError(err) ? 'Sign-in didn\'t complete — please try again.' : 'Sign-in error: ' + err.message);
  }
}

// Recognizes GIS/OAuth failures specifically, so callers can point the user
// at "reconnect your Google account" instead of a raw error string.
function isAuthError(err){
  const msg = (err && err.message) || '';
  return /not configured|access_denied|interaction_required|consent_required|invalid_grant|login_required|popup|timeout|needs_tap|token/i.test(msg);
}

// Every Google request goes through here: if Google says "too many requests"
// (429 — the request was not executed, so retrying is safe) wait and try
// again, and never let a hung connection block everything queued behind it.
const RATE_RETRY_MS = [2000, 6000, 15000];
async function gfetch(url, options){
  for(let attempt = 0; ; attempt++){
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 60000);
    let res;
    try{ res = await fetch(url, { ...(options || {}), signal: ctrl.signal }); }
    finally{ clearTimeout(timer); }
    if(res.status !== 429 || attempt >= RATE_RETRY_MS.length) return res;
    await new Promise(resolve => setTimeout(resolve, RATE_RETRY_MS[attempt]));
  }
}
function isRateLimit(err){ return /\(429\)/.test((err && err.message) || ''); }

// Sync, import and delete all read-then-write the same Sheet, so they take
// turns — two of them interleaving is what duplicates or resurrects rows.
// Never call a locking function from inside a locked task.
let sheetQueue = Promise.resolve();
function withSheetLock(task){
  const run = sheetQueue.then(task);
  sheetQueue = run.then(() => {}, () => {});
  return run;
}

// One renewal at a time: concurrent callers (a sync and a tap, say) share
// the same in-flight request instead of opening competing popups.
let renewInFlight = null;
let pendingTokenFail = null;
function renewConnection(force){
  if(!force && tokenLive()) return Promise.resolve(accessToken);
  if(!tokenClient) return Promise.reject(new Error('Not configured'));
  // Only ever open the Google popup in response to a tap. Background callers
  // (launch, timers, retries) get a quiet rejection instead.
  if(navigator.userActivation && !navigator.userActivation.isActive) return Promise.reject(new Error('needs_tap'));
  if(renewInFlight) return renewInFlight;
  const attempt = new Promise((resolve, reject) => {
    const timer = setTimeout(() => fail(new Error('timeout')), 20000);
    const done = () => { clearTimeout(timer); pendingTokenFail = null; };
    const fail = (err) => { done(); accessToken = null; persistToken(); updateAuthUI(); reject(err); };
    pendingTokenFail = fail;
    tokenClient.callback = (resp) => {
      if(resp.error) return fail(new Error(resp.error));
      accessToken = resp.access_token;
      tokenExpiry = Date.now() + (resp.expires_in * 1000) - 60000;
      persistToken();
      done();
      updateAuthUI();
      resolve(accessToken);
    };
    // login_hint: renew for the account already linked here, so Google doesn't
    // ask "which account?" on a phone signed into several.
    tokenClient.requestAccessToken({ prompt: '', login_hint: userEmail || undefined });
  });
  // Cleared only after the attempt settles — GIS can report a blocked popup
  // synchronously, i.e. before this assignment, so clearing from inside the
  // executor would leave a failed attempt stuck as "in flight" forever.
  renewInFlight = attempt;
  const clear = () => { if(renewInFlight === attempt) renewInFlight = null; };
  attempt.then(clear, clear);
  return attempt;
}

async function getValidToken(){
  if(tokenLive()) return accessToken;
  return renewConnection();
}

// Only one lookup/creation at a time, so two callers can't both create one.
let ensureSheetInFlight = null;
function ensureSpreadsheet(){
  if(!ensureSheetInFlight) ensureSheetInFlight = findOrCreateSpreadsheet().finally(() => { ensureSheetInFlight = null; });
  return ensureSheetInFlight;
}

async function findOrCreateSpreadsheet(){
  const key = sheetIdKey(userEmail);
  const token = await getValidToken();
  let id = localStorage.getItem(key);

  try{
    if(id){
      const check = await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${id}?fields=spreadsheetId`, { headers:{ Authorization:'Bearer '+token } });
      if(check.ok){ spreadsheetId = id; await loadSheetMeta(token); return id; }
      // Only a definite "it isn't there" forgets the stored sheet. A rate
      // limit, outage or auth hiccup must never lead to a second, empty one.
      if(check.status !== 404) throw new Error('Could not open your Sheet (' + check.status + ')');
      localStorage.removeItem(key);
    }

    const searchRes = await gfetch(
      'https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent("name='Gym Log Data' and trashed=false") + '&orderBy=createdTime&fields=files(id,name)',
      { headers:{ Authorization:'Bearer '+token } }
    );
    if(!searchRes.ok) throw new Error('Could not search your Drive (' + searchRes.status + ')');
    const found = await searchRes.json();
    if(found.files && found.files.length){
      spreadsheetId = found.files[0].id;
      localStorage.setItem(key, spreadsheetId);
      await loadSheetMeta(token);
      return spreadsheetId;
    }

    spreadsheetId = await createSpreadsheet(token);
    localStorage.setItem(key, spreadsheetId);
    return spreadsheetId;
  } finally {
    // Whichever path set spreadsheetId (or left it unset on failure), the
    // "Open Google Sheet" link needs to reflect it right away — this is
    // the only place spreadsheetId ever gets resolved, and it's called
    // from several spots (sign-in, a silent reconnect, any sync) that
    // don't all already refresh the UI themselves afterward.
    updateAuthUI();
  }
}

async function loadSheetMeta(token){
  const res = await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties(sheetId,title)`, { headers:{ Authorization:'Bearer '+token } });
  if(!res.ok) throw new Error('Failed to read spreadsheet (' + res.status + ')');
  const data = await res.json();
  sheetMetaCache = {};
  data.sheets.forEach(s => { sheetMetaCache[s.properties.title] = s.properties.sheetId; });
}

async function createSpreadsheet(token){
  const createRes = await gfetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method:'POST',
    headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' },
    body: JSON.stringify({
      properties:{ title:'Gym Log Data' },
      sheets:[ { properties:{ title:'Overview' } } ]
    })
  });
  if(!createRes.ok) throw new Error('Failed to create spreadsheet (' + createRes.status + ')');
  const created = await createRes.json();
  const id = created.spreadsheetId;

  await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${id}/values:batchUpdate`, {
    method:'POST',
    headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' },
    body: JSON.stringify({
      valueInputOption:'USER_ENTERED',
      data:[
        { range:'Overview!A1', values:[['Gym Log']] },
        { range:'Overview!A2', values:[['Each workout day gets its own tab, named by its date (e.g. "8 Aug 2026"). Tabs appear as you log workouts.']] }
      ]
    })
  });

  sheetMetaCache = {};
  created.sheets.forEach(s => { sheetMetaCache[s.properties.title] = s.properties.sheetId; });

  return id;
}

// Overview!A4:B4 holds ['Name', <display name>] — kept separate from the
// A1/A2 intro text above so it's easy to spot and edit by hand in the Sheet.
async function readDisplayNameFromSheet(token){
  if(!spreadsheetId) return null;
  const res = await gfetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Overview!B4`,
    { headers:{ Authorization:'Bearer '+token } }
  );
  if(!res.ok) return null;
  const data = await res.json();
  return (data.values && data.values[0] && data.values[0][0]) || null;
}
async function syncDisplayNameToSheet(token){
  if(!spreadsheetId) return;
  const name = getDisplayName();
  if(!name) return;
  await gfetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Overview!A4:B4?valueInputOption=USER_ENTERED`,
    { method:'PUT', headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' }, body: JSON.stringify({ values:[['Name', name]] }) }
  );
}

// Overview!A5:B5 holds ['Weight Unit', 'kg'|'lb'] — same pattern as the
// Name row above, one below it.
async function readWeightUnitFromSheet(token){
  if(!spreadsheetId) return null;
  const res = await gfetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Overview!B5`,
    { headers:{ Authorization:'Bearer '+token } }
  );
  if(!res.ok) return null;
  const data = await res.json();
  const value = (data.values && data.values[0] && data.values[0][0] || '').toLowerCase();
  return (value === 'kg' || value === 'lb') ? value : null;
}
async function syncWeightUnitToSheet(token){
  if(!spreadsheetId) return;
  await gfetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Overview!A5:B5?valueInputOption=USER_ENTERED`,
    { method:'PUT', headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' }, body: JSON.stringify({ values:[['Weight Unit', getWeightUnit()]] }) }
  );
}

const MONTH_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function sheetTitleForDate(iso){
  const d = new Date(iso);
  return `${d.getDate()} ${MONTH_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

// One row per SET: Exercise | Set | Reps | Weight | Set Time | Rest Time |
// Muscle | Type. A set's own Reps/Weight cell is still "/"-joined for any
// drop-set continuations (main stage + each drop) — a drop set genuinely
// is one set with stages — but nothing is packed *across* sets anymore,
// unlike the old one-row-per-exercise layout.
function sheetNumber(v){ return /^-?\d+(\.\d+)?$/.test(String(v)) ? Number(v) : v; }
function isOldFormatHeader(header){ return header[0] === 'Exercise' && header[1] === 'Sets'; }
function newHeaderRow(){
  return ['Exercise', 'Set', 'Reps', `Weight (${getWeightUnit().toUpperCase()})`, 'Set Time', 'Rest Time', 'Muscle', 'Type'];
}
function exerciseRowsForEntry(entry){
  const rows = [];
  entry.exercises.forEach(ex => {
    ex.sets.forEach((s, i) => {
      // Written with RAW (not "as if typed"), so a drop set like 12/10/8 stays
      // text instead of becoming a date; a plain set stays a real number.
      const cell = (key) => {
        const stages = setStages(s);
        if(stages.length === 1) return stages[0][key] === '' ? '-' : sheetNumber(stages[0][key]);
        return stages.map(st => st[key] === '' ? '-' : st[key]).join('/');
      };
      const reps = cell('reps'), weight = cell('weight');
      const setTime = s.setDurationMs ? fmtShort(s.setDurationMs) : '-';
      const restTime = s.restBeforeMs != null ? fmtShort(s.restBeforeMs) : '-';
      const row = [ex.name, i + 1, reps, weight, setTime, restTime, ex.muscle || '', ex.bodyweight ? 'Bodyweight' : ''];
      const exerciseNote = i === 0 ? (ex.note || '') : '';
      const dayNote = rows.length === 0 ? (entry.note || '') : '';
      // I–K stay untouched: the empty column I keeps the table apart from
      // Duration (J), and notes sit past it in L and M.
      if(exerciseNote || dayNote) row.push(null, null, null, exerciseNote, dayNote);
      rows.push(row);
    });
  });
  return rows;
}

// Writes a note (or clears it) on column A of a contiguous row range in one
// batch call — the shared primitive behind both tagging a freshly-appended
// entry (one uniform note) and re-tagging a migrated tab (a different note
// per row, since migrated rows came from different original workouts).
async function writeRowNotes(token, sheetId, startRow, endRow, notes){
  const rows = notes.map(note => ({ values: [ note ? { note } : {} ] }));
  const res = await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
    method:'POST',
    headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' },
    body: JSON.stringify({ requests:[ {
      updateCells:{
        range:{ sheetId, startRowIndex:startRow-1, endRowIndex:endRow, startColumnIndex:0, endColumnIndex:1 },
        rows,
        fields:'note'
      }
    } ] })
  });
  if(!res.ok) throw new Error('Could not tag rows (' + res.status + ')');
}

async function setHeaderBold(token, sheetId){
  await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
    method:'POST',
    headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' },
    body: JSON.stringify({ requests:[ {
      repeatCell:{
        range:{ sheetId, startRowIndex:0, endRowIndex:1 },
        cell:{ userEnteredFormat:{ textFormat:{ bold:true } } },
        fields:'userEnteredFormat.textFormat.bold'
      }
    } ] })
  });
}

// Converts an existing date tab still in the old one-row-per-exercise
// format into the new one-row-per-set format, in place — automatically,
// the first time that tab is touched after this update. Nothing already
// logged is at risk: everything is read and fully reconstructed in memory
// first, written to a temporary staging tab, and only once that staging
// tab is completely written and re-tagged does the old tab get removed and
// the staging tab renamed into its place. A failure at any point leaves
// either the untouched original tab, or both the original and a retryable
// staging tab — never a half-rewritten original.
async function migrateDateSheetIfNeeded(token, title){
  const headerRes = await gfetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(`'${title}'!A1:H1`)}`,
    { headers:{ Authorization:'Bearer '+token } }
  );
  if(!headerRes.ok) throw new Error('Migration: could not read "' + title + '" (' + headerRes.status + ')');
  const headerData = await headerRes.json();
  const header = (headerData.values && headerData.values[0]) || [];
  if(!isOldFormatHeader(header)) return; // already new format, or not one of ours — leave alone

  const fullRes = await gfetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}` +
    `?ranges=${encodeURIComponent(`'${title}'!A1:I5000`)}` +
    `&fields=${encodeURIComponent('sheets.data.rowData.values(formattedValue,note)')}`,
    { headers:{ Authorization:'Bearer '+token } }
  );
  if(!fullRes.ok) throw new Error('Migration: could not read "' + title + '" (' + fullRes.status + ')');
  const fullData = await fullRes.json();
  const rowData = (fullData.sheets && fullData.sheets[0] && fullData.sheets[0].data && fullData.sheets[0].data[0] && fullData.sheets[0].data[0].rowData) || [];

  // Old Duration cell (F2, row index 1) — carried over to the new J1/J2 spot.
  const oldDurationCell = rowData[1] && rowData[1].values && rowData[1].values[5];
  const durationText = (oldDurationCell && oldDurationCell.formattedValue) || null;

  const newRows = [];
  const newNotes = [];
  rowData.slice(1).forEach(rd => {
    const cells = (rd.values || []).map(c => (c && c.formattedValue) || '');
    const note = (rd.values && rd.values[0] && rd.values[0].note) || null;
    if(!cells[0]) return; // fully blank row
    if(/^—/.test(cells[0])){
      newRows.push([cells[0], '', '', '', '', '', '', '']);
      newNotes.push(null);
      return;
    }
    const name = cells[0];
    const muscle = cells[4] || '';
    const type = cells[6] || '';
    const repsParts = (cells[2] || '').split('+');
    const weightParts = (cells[3] || '').split('+');
    const setTimeParts = (cells[7] || '').split('+');
    const restTimeParts = (cells[8] || '').split('+');
    repsParts.forEach((rp, i) => {
      newRows.push([
        name, i + 1, sheetNumber(rp), sheetNumber(weightParts[i] || '-'), setTimeParts[i] || '-', restTimeParts[i] || '-', muscle, type
      ]);
      newNotes.push(note);
    });
  });

  const tempTitle = title + ' (migrating)';
  if(sheetMetaCache && sheetMetaCache[tempTitle] != null){
    // Leftover from a previously interrupted migration attempt — the
    // original tab is still intact (we never got as far as removing it),
    // so it's safe to discard this stale attempt and redo it cleanly.
    await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
      method:'POST', headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' },
      body: JSON.stringify({ requests:[ { deleteSheet:{ sheetId: sheetMetaCache[tempTitle] } } ] })
    });
    delete sheetMetaCache[tempTitle];
  }

  const addRes = await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
    method:'POST', headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' },
    body: JSON.stringify({ requests:[ { addSheet:{ properties:{ title: tempTitle, gridProperties:{ frozenRowCount:1 } } } } ] })
  });
  if(!addRes.ok) throw new Error('Migration: could not stage "' + title + '" (' + addRes.status + ')');
  const added = await addRes.json();
  const tempSheetId = added.replies[0].addSheet.properties.sheetId;
  if(!sheetMetaCache) sheetMetaCache = {};
  sheetMetaCache[tempTitle] = tempSheetId;

  const headerWriteRes = await gfetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(`'${tempTitle}'!A1:H1`)}?valueInputOption=RAW`,
    { method:'PUT', headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' }, body: JSON.stringify({ values:[ newHeaderRow() ] }) }
  );
  if(!headerWriteRes.ok) throw new Error('Migration: could not write header for "' + title + '"');

  if(newRows.length){
    const appendRes = await gfetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(`'${tempTitle}'!A1`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      { method:'POST', headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' }, body: JSON.stringify({ values: newRows }) }
    );
    if(!appendRes.ok) throw new Error('Migration: could not write rows for "' + title + '"');
    const appendData = await appendRes.json();
    const updatedRange = appendData.updates && appendData.updates.updatedRange;
    const m = /!A(\d+):[A-Za-z]+(\d+)/.exec(updatedRange || '');
    if(m) await writeRowNotes(token, tempSheetId, parseInt(m[1], 10), parseInt(m[2], 10), newNotes);
  }

  if(durationText){
    await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`, {
      method:'POST', headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' },
      body: JSON.stringify({ valueInputOption:'RAW', data:[
        { range:`'${tempTitle}'!J1`, values:[['Duration']] },
        { range:`'${tempTitle}'!J2`, values:[[durationText]] }
      ] })
    });
  }

  await setHeaderBold(token, tempSheetId);

  // Everything is staged and verified — safe to remove the old tab and
  // rename the staging tab into its place, in one atomic batch.
  const oldSheetId = sheetMetaCache[title];
  const swapRes = await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
    method:'POST', headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' },
    body: JSON.stringify({ requests:[
      { deleteSheet:{ sheetId: oldSheetId } },
      { updateSheetProperties:{ properties:{ sheetId: tempSheetId, title }, fields:'title' } }
    ] })
  });
  if(!swapRes.ok) throw new Error('Migration: could not finalize "' + title + '"');

  sheetMetaCache[title] = tempSheetId;
  delete sheetMetaCache[tempTitle];
}

// Which tabs are already known to be in the current format. Remembered per
// spreadsheet so each tab is checked once — not on every sync, which would
// cost one request per workout day and run into Google's per-minute limit.
function migratedKey(){ return 'gymlog_migrated_tabs_' + spreadsheetId; }
function knownCurrentTabs(){ return new Set(loadList(migratedKey())); }
function rememberCurrentTabs(set){ localStorage.setItem(migratedKey(), JSON.stringify([...set])); }

// Converts any old-format date tab. Only tabs named like a date are ever
// looked at, so tabs you add yourself are never touched. Headers of all
// unchecked tabs are read in one request per 100.
async function migrateAllDateSheets(token){
  if(!sheetMetaCache) await loadSheetMeta(token);
  const done = knownCurrentTabs();
  const titles = Object.keys(sheetMetaCache).filter(t => parseSheetTitleToDateParts(t) && !done.has(t));
  for(let i = 0; i < titles.length; i += 100){
    const chunk = titles.slice(i, i + 100);
    const ranges = chunk.map(t => 'ranges=' + encodeURIComponent(`'${t}'!A1:H1`)).join('&');
    const res = await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchGet?${ranges}`, { headers:{ Authorization:'Bearer '+token } });
    if(!res.ok) break; // retried on the next sync
    const data = await res.json();
    for(let j = 0; j < chunk.length; j++){
      const range = (data.valueRanges || [])[j];
      const header = (range && range.values && range.values[0]) || [];
      if(header[1] === 'Set'){ done.add(chunk[j]); continue; }
      if(!isOldFormatHeader(header)) continue;
      try{ await migrateDateSheetIfNeeded(token, chunk[j]); done.add(chunk[j]); }
      catch(e){ /* best-effort — this tab is retried on the next sign-in/sync */ }
    }
  }
  rememberCurrentTabs(done);
}

async function ensureDateSheet(token, title){
  if(sheetMetaCache && sheetMetaCache[title] != null){
    const done = knownCurrentTabs();
    if(!done.has(title)){
      await migrateDateSheetIfNeeded(token, title);
      done.add(title); rememberCurrentTabs(done);
    }
    return sheetMetaCache[title];
  }

  const addRes = await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
    method:'POST',
    headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' },
    body: JSON.stringify({ requests:[ { addSheet:{ properties:{ title, gridProperties:{ frozenRowCount:1 } } } } ] })
  });
  if(!addRes.ok) throw new Error('Failed to create tab "' + title + '" (' + addRes.status + ')');
  const added = await addRes.json();
  const sheetId = added.replies[0].addSheet.properties.sheetId;

  const headerRange = `'${title}'!A1:H1`;
  const headerRes = await gfetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(headerRange)}?valueInputOption=RAW`,
    { method:'PUT', headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' }, body: JSON.stringify({ values:[ newHeaderRow() ] }) }
  );
  if(!headerRes.ok) throw new Error('Failed to write header for "' + title + '" (' + headerRes.status + ')');
  await setHeaderBold(token, sheetId);

  if(!sheetMetaCache) sheetMetaCache = {};
  sheetMetaCache[title] = sheetId;
  return sheetId;
}

// Every row written for a given workout gets an invisible note on column A
// (e.g. "wk:<id>") so we can find and remove exactly those rows later if the
// workout is deleted — without adding a visible ID column to the table.
async function tagRowsWithWorkoutId(token, sheetId, updatedRange, workoutId){
  const m = /!A(\d+):[A-Za-z]+(\d+)/.exec(updatedRange || '');
  if(!m) return;
  const start = parseInt(m[1], 10);
  const end = parseInt(m[2], 10);
  await writeRowNotes(token, sheetId, start, end, Array.from({ length: end - start + 1 }, () => 'wk:' + workoutId));
}

// J1/J2 hold the day's total workout duration — separate from the A:H
// exercise table so it never collides with it (column F now holds Rest
// Time, where Duration used to live before the one-row-per-set redesign).
// Written unconditionally (even to "00:00:00") every sync so it always
// reflects entry.durationMs, including for a duration-only save with no
// exercises yet.
async function writeDurationCell(token, title, durationMs, hasNotes){
  const res = await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`, {
    method:'POST',
    headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' },
    body: JSON.stringify({
      valueInputOption:'RAW',
      data:[
        { range:`'${title}'!J1`, values:[['Duration']] },
        { range:`'${title}'!J2`, values:[[fmt(durationMs || 0)]] },
        ...(hasNotes ? [{ range:`'${title}'!L1:M1`, values:[['Exercise Note', 'Day Note']] }] : [])
      ]
    })
  });
  if(!res.ok) throw new Error('Could not write duration (' + res.status + ')');
}

async function syncEntry(token, entry){
  const title = sheetTitleForDate(entry.date);
  const sheetId = await ensureDateSheet(token, title);

  const exerciseRows = exerciseRowsForEntry(entry);
  if(exerciseRows.length === 0){ // duration-only save, nothing else to write
    await writeDurationCell(token, title, entry.durationMs);
    return;
  }

  // If this tab already has rows from an earlier workout logged the same day,
  // add a small time-stamped separator so the two sessions don't blend together.
  const existingRes = await gfetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(`'${title}'!A2:A`)}`,
    { headers:{ Authorization:'Bearer '+token } }
  );
  const existingData = existingRes.ok ? await existingRes.json() : null;
  const hasPriorSession = !!(existingData && existingData.values && existingData.values.length);

  const rows = [];
  if(hasPriorSession){
    const time = new Date(entry.date).toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit' });
    rows.push([`— ${time} —`, '', '', '', '', '', '', '']);
  }
  rows.push(...exerciseRows);

  const appendRange = `'${title}'!A1`;
  const appendRes = await gfetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(appendRange)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    { method:'POST', headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' }, body: JSON.stringify({ values: rows }) }
  );
  if(!appendRes.ok) throw new Error('Append failed for "' + title + '" (' + appendRes.status + ')');
  const appendData = await appendRes.json();
  const updatedRange = appendData.updates && appendData.updates.updatedRange;

  // Untagged rows could never be replaced, deleted or restored — if tagging
  // fails, take them back out and let the whole workout retry later.
  try{ await tagRowsWithWorkoutId(token, sheetId, updatedRange, entry.id); }
  catch(err){
    await removeAppendedRows(token, sheetId, updatedRange).catch(() => {});
    throw err;
  }

  // Written after the rows: inserting rows would otherwise push J2 down.
  await writeDurationCell(token, title, entry.durationMs, exerciseRows.some(r => r.length > 8));
}

async function removeAppendedRows(token, sheetId, updatedRange){
  const m = /!A(\d+):[A-Za-z]+(\d+)/.exec(updatedRange || '');
  if(!m) return;
  await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
    method:'POST',
    headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' },
    body: JSON.stringify({ requests:[ { deleteDimension:{ range:{ sheetId, dimension:'ROWS', startIndex: Number(m[1]) - 1, endIndex: Number(m[2]) } } } ] })
  });
}

// Finds the rows tagged for this workout in its date tab and removes them.
// Returns quietly (no throw) if the workout was never synced, its tab is
// gone, or the rows can't be found — deletion is always best-effort so it
// never blocks the local delete.
async function deleteFromSheet(entry){
  if(!userEmail) return;
  const token = await getValidToken();
  if(!spreadsheetId) await ensureSpreadsheet();
  const title = sheetTitleForDate(entry.date);
  if(!sheetMetaCache) await loadSheetMeta(token);
  let sheetId = sheetMetaCache[title];
  if(sheetId == null) return; // no tab for that date — nothing to remove

  const getRes = await gfetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}` +
    `?ranges=${encodeURIComponent(`'${title}'!A2:A2000`)}` +
    `&fields=${encodeURIComponent('sheets.data.rowData.values.note')}`,
    { headers:{ Authorization:'Bearer '+token } }
  );
  if(!getRes.ok) throw new Error('Could not read sheet (' + getRes.status + ')');
  const data = await getRes.json();
  const rowData = (data.sheets && data.sheets[0] && data.sheets[0].data && data.sheets[0].data[0] && data.sheets[0].data[0].rowData) || [];

  // A merged (one-entry-per-day) record can carry rows tagged under several
  // older ids that got folded into it — clean up all of them, not just the
  // current id, so nothing orphaned is left for a future restore to find.
  const markers = new Set((entry.mergedIds && entry.mergedIds.length ? entry.mergedIds : [entry.id]).map(id => 'wk:' + id));
  const matchedRows = [];
  rowData.forEach((row, idx) => {
    const note = row.values && row.values[0] && row.values[0].note;
    if(note && markers.has(note)) matchedRows.push(idx + 2); // rowData[0] corresponds to sheet row 2
  });
  if(matchedRows.length === 0) return; // rows already gone or were never tagged

  matchedRows.sort((a, b) => a - b);
  const ranges = [];
  let rangeStart = matchedRows[0], rangeEnd = matchedRows[0];
  for(let i = 1; i < matchedRows.length; i++){
    if(matchedRows[i] === rangeEnd + 1){ rangeEnd = matchedRows[i]; }
    else { ranges.push([rangeStart, rangeEnd]); rangeStart = rangeEnd = matchedRows[i]; }
  }
  ranges.push([rangeStart, rangeEnd]);

  // Highest row range first within the same batch, so deleting one range
  // never shifts the row numbers already computed for another.
  const requests = ranges
    .sort((a, b) => b[0] - a[0])
    .map(([start, end]) => ({ deleteDimension:{ range:{ sheetId, dimension:'ROWS', startIndex: start - 1, endIndex: end } } }));

  const delRes = await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
    method:'POST',
    headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' },
    body: JSON.stringify({ requests })
  });
  if(!delRes.ok) throw new Error('Sheet delete failed (' + delRes.status + ')');
}

// The one safe way to put an entry's current exercises in the Sheet,
// whether it's brand new or being re-synced after a local edit/merge:
// always clear out anything already tagged for it first, then append fresh.
// deleteFromSheet is a no-op when there's nothing tagged yet, so this is
// exactly as cheap for a first-ever sync as calling syncEntry alone was —
// it just also guarantees a stale prior sync can never be duplicated.
async function resyncEntryToSheet(token, entry){
  await deleteFromSheet(entry);
  await syncEntry(token, entry);
  // Rows are now tagged fresh under entry.id only, so any ids merged in
  // from other local entries no longer exist in the Sheet under their own
  // tags — stop tracking them, keeping mergedIds from growing forever.
  entry.mergedIds = [entry.id];
}

function parseSheetTitleToDateParts(title){
  const m = /^(\d{1,2}) ([A-Za-z]{3}) (\d{4})$/.exec((title || '').trim());
  if(!m) return null;
  const monthIdx = MONTH_SHORT.indexOf(m[2]);
  if(monthIdx === -1) return null;
  return { day: parseInt(m[1], 10), month: monthIdx, year: parseInt(m[3], 10) };
}

function parseSeparatorTime(text){
  const m = /—\s*(\d{1,2})[:.](\d{2})\s*([AP]\.?\s?M\.?)?\s*—/i.exec(text || '');
  if(!m) return null;
  let hours = parseInt(m[1], 10);
  const minutes = parseInt(m[2], 10);
  if(m[3]){ // 12-hour clock; without AM/PM it's already 24-hour
    const isPM = /^p/i.test(m[3]);
    if(isPM && hours !== 12) hours += 12;
    if(!isPM && hours === 12) hours = 0;
  }
  return { hours, minutes };
}

// Parses one wk:<id> group's rows for a tab still in the old one-row-per-
// exercise format — kept only as the fallback for a tab that hasn't been
// migrated yet (or a migration attempt that failed); every new sync writes
// and reads the new format exclusively.
function exercisesFromOldFormatRows(rows){
  return rows.filter(r => r[0] && !/^—/.test(r[0])).map(r => {
    const repsParts = (r[2] || '').split('+');
    const weightParts = (r[3] || '').split('+');
    const setTimeParts = (r[7] || '').split('+');
    const restTimeParts = (r[8] || '').split('+');
    const sets = repsParts.map((rp, i) => {
      const repStages = rp.split('/');
      const weightStages = (weightParts[i] || '').split('/');
      const mainReps = repStages[0], mainWeight = weightStages[0];
      const set = {
        reps: (mainReps === '-' || mainReps === '' || mainReps == null) ? '' : Number(mainReps),
        weight: (mainWeight === '-' || mainWeight == null || mainWeight === '') ? '' : Number(mainWeight)
      };
      if(repStages.length > 1){
        const drops = repStages.slice(1).map((dr, di) => {
          const dw = weightStages[di + 1];
          return { reps: (dr === '-' || dr === '') ? '' : Number(dr), weight: (dw == null || dw === '-') ? '' : Number(dw) };
        });
        if(drops.length) set.drops = drops;
      }
      const setTimeMs = parseShortToMs(setTimeParts[i]);
      if(setTimeMs != null) set.setDurationMs = setTimeMs;
      const restTimeMs = parseShortToMs(restTimeParts[i]);
      if(restTimeMs != null) set.restBeforeMs = restTimeMs;
      return set;
    });
    return { name: r[0], muscle: r[4] || '', bodyweight: r[6] === 'Bodyweight', sets };
  });
}

// Parses one wk:<id> group's rows for a tab in the current one-row-per-set
// format: a new exercise starts wherever the Set column reads 1 (or on the
// very first row), and every following row until the next "Set 1" belongs
// to that same exercise.
function exercisesFromNewFormatRows(rows){
  const exercises = [];
  let currentEx = null;
  rows.forEach(r => {
    if(!r[0] || /^—/.test(r[0])) return;
    const setNum = Number(r[1]) || 1;
    if(setNum === 1 || !currentEx){
      currentEx = { name: r[0], muscle: r[6] || '', bodyweight: r[7] === 'Bodyweight', sets: [] };
      if(cleanNote(r[11])) currentEx.note = cleanNote(r[11]);
      exercises.push(currentEx);
    }
    const repStages = (r[2] || '').split('/');
    const weightStages = (r[3] || '').split('/');
    const mainReps = repStages[0], mainWeight = weightStages[0];
    const set = {
      reps: (mainReps === '-' || mainReps === '' || mainReps == null) ? '' : Number(mainReps),
      weight: (mainWeight === '-' || mainWeight == null || mainWeight === '') ? '' : Number(mainWeight)
    };
    if(repStages.length > 1){
      const drops = repStages.slice(1).map((dr, di) => {
        const dw = weightStages[di + 1];
        return { reps: (dr === '-' || dr === '') ? '' : Number(dr), weight: (dw == null || dw === '-') ? '' : Number(dw) };
      });
      if(drops.length) set.drops = drops;
    }
    const setTimeMs = parseShortToMs(r[4]);
    if(setTimeMs != null) set.setDurationMs = setTimeMs;
    const restTimeMs = parseShortToMs(r[5]);
    if(restTimeMs != null) set.restBeforeMs = restTimeMs;
    currentEx.sets.push(set);
  });
  return exercises;
}

// Human-readable summary of what a restore changed, shared by the sign-in
// flow and the Settings restore button.
function describeRestore(r){
  const parts = [];
  if(r.notes > 0) parts.push(`${r.notes} rest day entr${r.notes===1?'y':'ies'}`);
  if(r.workouts > 0) parts.push(`${r.workouts} workout${r.workouts===1?'':'s'}`);
  if(r.weights > 0) parts.push(`${r.weights} weight entr${r.weights===1?'y':'ies'}`);
  if(r.muscles > 0) parts.push(`muscle groups for ${r.muscles} exercise${r.muscles===1?'':'s'}`);
  return parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : (parts[0] || '');
}

// Every feature (History, Calendar, Progress, Muscle groups, Attendance,
// Body Weight) is derived from the same local data, and the Sheet is the
// backup of that data — so whenever the app opens signed in, quietly pull
// anything the Sheet has that this device doesn't. Additive only (same
// rules as Restore), silent on failure, never more than one at a time.
let sheetIngestInFlight = false;
function ingestFromSheetQuietly(){
  if(!userEmail || sheetIngestInFlight) return Promise.resolve();
  sheetIngestInFlight = true;
  return restoreFromSheet().catch(() => {}).finally(() => { sheetIngestInFlight = false; });
}

// Rebuilds local workout entries from whatever is currently sitting in the
// Sheet, using the same "wk:<id>" row notes that power remote delete to
// regroup rows back into distinct workouts — so a wiped phone or a brand
// new device can recover everything: exercises, sets, drop-set stages,
// bodyweight flags, per-set timing, and session duration.
async function restoreFromSheet(){
  if(!userEmail) throw new Error('Not signed in');
  await getValidToken(); // first, while still inside the tap that asked for this
  return withSheetLock(restoreFromSheetLocked);
}

async function restoreFromSheetLocked(){
  const nothing = { workouts: 0, weights: 0, muscles: 0, notes: 0 };
  const who = userEmail;
  if(!who) return nothing;
  const token = await getValidToken();
  if(!spreadsheetId) await ensureSpreadsheet();

  const res = await gfetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}` +
    `?fields=${encodeURIComponent('sheets(properties(title),data(rowData(values(formattedValue,effectiveValue,note))))')}`,
    { headers:{ Authorization:'Bearer '+token } }
  );
  if(!res.ok) throw new Error('Could not read spreadsheet (' + res.status + ')');
  const data = await res.json();
  if(userEmail !== who) return nothing; // signed out / switched while loading

  // Flatten mergedIds too, not just the current top-level id — otherwise a
  // workout that was already folded into another day's entry (and so no
  // longer has an entry of its own) looks "new" again on every restore.
  const existingIds = new Set();
  history.forEach(h => (h.mergedIds && h.mergedIds.length ? h.mergedIds : [h.id]).forEach(id => existingIds.add(id)));
  // Deleted here (even if the Sheet hasn't caught up yet) stays deleted.
  loadList(K_DELETED_IDS).forEach(id => existingIds.add(id));
  loadPendingDeletes().forEach(e => entryIds(e).forEach(id => existingIds.add(id)));
  const restored = [];

  // Body Weight is independent primary data (unlike Weekly/Monthly/Yearly
  // Progress, which are purely derived from workout history and so never
  // need reading back) — restore has to actually read it. Same "never
  // touch what's already here" policy as workouts: only dates missing
  // locally get added, an existing local entry for a date always wins.
  const existingWeightDates = new Set(bodyweightLog.map(e => dateKey(new Date(e.date))));
  loadList(K_BW_DELETED).forEach(k => existingWeightDates.add(k));
  let restoredWeightCount = 0;
  let musclesFilled = 0;
  // Same policy for rest day notes: this device wins, deletions stay deleted.
  const skipNoteDates = new Set(restDayKeys().concat(loadList(K_REST_NOTES_DELETED)));
  const restoredNoteDates = new Set();

  (data.sheets || []).forEach(sheet => {
    const title = sheet.properties.title;
    if(title === 'Overview'){
      const overviewRows = (sheet.data && sheet.data[0] && sheet.data[0].rowData) || [];
      if(!getDisplayName()){
        const nameCell = overviewRows[3] && overviewRows[3].values && overviewRows[3].values[1];
        const sheetName = nameCell && nameCell.formattedValue;
        if(sheetName){
          localStorage.setItem(K_DISPLAY_NAME, sheetName);
          displayNameInput.value = sheetName;
          renderBrandGreeting();
        }
      }
      // Only adopt the Sheet's weight unit on a genuinely fresh device (no
      // local history yet) — same signal used elsewhere in this function —
      // so restoring never silently flips units on a device already in use.
      if(history.length === 0){
        const unitCell = overviewRows[4] && overviewRows[4].values && overviewRows[4].values[1];
        const sheetUnit = ((unitCell && unitCell.formattedValue) || '').toLowerCase();
        if(sheetUnit === 'kg' || sheetUnit === 'lb') localStorage.setItem(K_WEIGHT_UNIT, sheetUnit);
      }
      return;
    }
    if(title === 'Body Weight'){
      const rows = (sheet.data && sheet.data[0] && sheet.data[0].rowData) || [];
      for(let i = 1; i < rows.length; i++){ // row 0 is the header
        const cells = rows[i].values || [];
        const dateStr = (cells[0] && cells[0].formattedValue) || '';
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
        if(!m) continue;
        if(existingWeightDates.has(dateStr)) continue; // local entry for this date wins, same as workouts
        const weightCell = cells[1];
        const weight = (weightCell && weightCell.effectiveValue && typeof weightCell.effectiveValue.numberValue === 'number')
          ? weightCell.effectiveValue.numberValue
          : parseFloat(weightCell && weightCell.formattedValue);
        if(!(weight > 0)) continue;
        const [, y, mo, d] = m;
        bodyweightLog.push({ id: uid(), date: new Date(Number(y), Number(mo) - 1, Number(d), 12).toISOString(), weight });
        existingWeightDates.add(dateStr);
        restoredWeightCount++;
      }
      return;
    }
    if(title === REST_NOTES_TAB){
      const rows = (sheet.data && sheet.data[0] && sheet.data[0].rowData) || [];
      for(let i = 1; i < rows.length; i++){
        const cells = rows[i].values || [];
        const day = (cells[0] && cells[0].formattedValue) || '';
        const note = cleanNote(cells[1] && cells[1].formattedValue, DAY_NOTE_MAX);
        const sick = isSickCell(cells[2] && cells[2].formattedValue);
        if(!/^\d{4}-\d{2}-\d{2}$/.test(day) || (!note && !sick) || skipNoteDates.has(day)) continue;
        if(note) restNotes[day] = joinNotes(restNotes[day], note);
        if(sick) sickDays[day] = true;
        restoredNoteDates.add(day);
      }
      return;
    }
    const dateParts = parseSheetTitleToDateParts(title);
    if(!dateParts) return;

    const rowData = (sheet.data && sheet.data[0] && sheet.data[0].rowData) || [];
    const headerCells = ((rowData[0] && rowData[0].values) || []).map(c => (c && c.formattedValue) || '');
    // New tabs are one-row-per-set (column B header "Set"); anything not yet
    // migrated is still the old one-row-per-exercise format ("Sets") — read
    // correctly either way, so a tab migration hasn't reached yet (or one
    // that failed) is always still fully restorable.
    const isNewFormat = headerCells[1] === 'Set';

    // Duration lives at J2 in the new format, F2 in the old — independent of
    // the exercise rows either way; only the first reconstructed group for
    // this tab gets it, so merging same-day groups afterward doesn't
    // double-count it.
    const durationCell = isNewFormat
      ? (rowData[1] && rowData[1].values && rowData[1].values[9])
      : (rowData[1] && rowData[1].values && rowData[1].values[5]);
    const tabDurationMs = parseDurationToMs(durationCell && durationCell.formattedValue);
    let durationAssigned = false;

    const groups = [];
    let current = null;
    for(let i = 1; i < rowData.length; i++){ // row 0 is the header
      const rawCells = rowData[i].values || [];
      const note = rawCells[0] && rawCells[0].note;
      if(!note || !note.startsWith('wk:')){ current = null; continue; }
      const workoutId = note.slice(3);
      if(!current || current.workoutId !== workoutId){
        current = { workoutId, rows: [] };
        groups.push(current);
      }
      current.rows.push(rawCells.map(c => (c && c.formattedValue) || ''));
    }

    groups.forEach(g => {
      let rows = g.rows;
      let hh = 12, mm = 0;
      if(rows[0] && /^—/.test(rows[0][0])){
        const sepTime = parseSeparatorTime(rows[0][0]);
        if(sepTime){ hh = sepTime.hours; mm = sepTime.minutes; }
        rows = rows.slice(1);
      }

      const exercises = isNewFormat ? exercisesFromNewFormatRows(rows) : exercisesFromOldFormatRows(rows);
      const dayNote = isNewFormat ? rows.reduce((note, r) => joinNotes(note, cleanNote(r[12], DAY_NOTE_MAX)), '') : '';

      if(existingIds.has(g.workoutId)){
        // Already here — but a workout logged before muscle groups existed
        // (or without one picked) may have a muscle group in the Sheet that
        // this device never got. Fill only blanks; never overwrite a group
        // that's already set locally.
        const local = history.find(h => (h.mergedIds && h.mergedIds.length ? h.mergedIds : [h.id]).includes(g.workoutId));
        if(local){
          exercises.forEach(se => {
            if(!se.muscle) return;
            local.exercises.forEach(le => {
              if(!le.muscle && le.name.trim().toLowerCase() === se.name.trim().toLowerCase()){ le.muscle = se.muscle; musclesFilled++; }
            });
          });
        }
        return;
      }
      if(exercises.length === 0) return;

      const entryDate = new Date(dateParts.year, dateParts.month, dateParts.day, hh, mm);
      const durationMs = durationAssigned ? 0 : tabDurationMs;
      durationAssigned = true;
      restored.push({ id: g.workoutId, mergedIds: [g.workoutId], date: entryDate.toISOString(), durationMs, exercises, synced: true, tabDurationMs, ...(dayNote ? { note: dayNote } : {}) });
      existingIds.add(g.workoutId);
    });
  });

  const incoming = dropAlreadyPresent(restored);
  if(restored.length) saveHistory(); // ids/durations may have been folded in above
  if(incoming.length){
    history = mergeHistoryByDay(history.concat(incoming));
    saveHistory();
    incoming.forEach(entry => entry.exercises.forEach(ex => rememberExercise(ex.name, ex.muscle, ex.bodyweight)));
    renderHistoryUnlessEditing();
    renderCalendar();
    renderProgress();
    renderAttendance();
  }
  if(musclesFilled){
    saveHistory();
    renderHistoryUnlessEditing();
    renderCalendar();
    renderProgress();
  }
  if(restoredWeightCount){
    saveBodyweightLog();
    renderBodyweight();
  }
  if(restoredNoteDates.size) saveRestNotes();
  if(foldRestNotes() || restoredNoteDates.size){
    renderHistoryUnlessEditing();
    renderCalendar();
  }
  return { workouts: incoming.length, weights: restoredWeightCount, muscles: musclesFilled, notes: restoredNoteDates.size };
}

// A day this device already has can come back from the Sheet under an id it
// doesn't know (another device re-uploaded the merged day). Anything identical
// to what's already here is not added a second time.
function exerciseSignature(ex){
  return JSON.stringify([ex.name.trim().toLowerCase(), ex.sets.map(s => setStages(s).map(st => [String(st.reps), String(st.weight)]))]);
}
function dropAlreadyPresent(restored){
  const available = new Map(); // day -> signature counts already on this device
  const incoming = [];
  restored.forEach(entry => {
    const day = dateKey(new Date(entry.date));
    const local = history.find(h => dateKey(new Date(h.date)) === day);
    const dayDuration = entry.tabDurationMs || 0;
    delete entry.tabDurationMs;
    if(!local){ incoming.push(entry); return; }
    if(!available.has(day)){
      const counts = new Map();
      local.exercises.forEach(ex => { const k = exerciseSignature(ex); counts.set(k, (counts.get(k) || 0) + 1); });
      available.set(day, counts);
    }
    const counts = available.get(day);
    entry.exercises = entry.exercises.filter(ex => {
      const k = exerciseSignature(ex);
      if(counts.get(k) > 0){
        counts.set(k, counts.get(k) - 1);
        // Same exercise already here — keep a note only the Sheet has.
        const same = ex.note && local.exercises.find(le => !le.note && exerciseSignature(le) === k);
        if(same) same.note = ex.note;
        return false;
      }
      return true;
    });
    if(entry.note) local.note = joinNotes(local.note, entry.note);
    // The Sheet's duration is the day's total, so take the larger — don't add.
    local.durationMs = Math.max(local.durationMs || 0, dayDuration);
    entry.durationMs = 0;
    if(entry.exercises.length) incoming.push(entry);
    else local.mergedIds = entryIds(local).concat(entry.mergedIds);
  });
  return incoming;
}

// ---------- Attendance Sheets sync (Weekly Progress / Monthly Progress tabs) ----------
// These are full-rebuild summary tabs, unlike the per-date exercise tabs:
// every sync clears and rewrites the whole table from local history, since
// they're recomputed aggregates rather than an append-only log. No row
// tagging or delete-by-marker is needed here — a full overwrite is simpler
// and just as safe for a tab that's entirely derived data.
async function ensureAggregateSheet(token, title, headers){
  if(!sheetMetaCache) await loadSheetMeta(token);
  if(sheetMetaCache[title] != null) return sheetMetaCache[title];

  const addRes = await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
    method:'POST',
    headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' },
    body: JSON.stringify({ requests:[ { addSheet:{ properties:{ title, gridProperties:{ frozenRowCount:1 } } } } ] })
  });
  if(!addRes.ok) throw new Error('Failed to create tab "' + title + '" (' + addRes.status + ')');
  const added = await addRes.json();
  const sheetId = added.replies[0].addSheet.properties.sheetId;

  const endCol = String.fromCharCode(65 + headers.length - 1);
  const headerRange = `'${title}'!A1:${endCol}1`;
  const headerRes = await gfetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(headerRange)}?valueInputOption=USER_ENTERED`,
    { method:'PUT', headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' }, body: JSON.stringify({ values:[headers] }) }
  );
  if(!headerRes.ok) throw new Error('Failed to write header for "' + title + '" (' + headerRes.status + ')');

  await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
    method:'POST',
    headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' },
    body: JSON.stringify({ requests:[ {
      repeatCell:{
        range:{ sheetId, startRowIndex:0, endRowIndex:1 },
        cell:{ userEnteredFormat:{ textFormat:{ bold:true } } },
        fields:'userEnteredFormat.textFormat.bold'
      }
    } ] })
  });

  if(!sheetMetaCache) sheetMetaCache = {};
  sheetMetaCache[title] = sheetId;
  return sheetId;
}

async function overwriteAggregateSheet(token, title, rows, colCount){
  const endCol = String.fromCharCode(65 + colCount - 1);
  const clearRange = `'${title}'!A2:${endCol}5000`;
  const clearRes = await gfetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(clearRange)}:clear`, {
    method:'POST', headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' }
  });
  if(!clearRes.ok) throw new Error('Failed to clear "' + title + '" (' + clearRes.status + ')');
  if(rows.length === 0) return;
  const writeRange = `'${title}'!A2:${endCol}${rows.length + 1}`;
  const writeRes = await gfetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(writeRange)}?valueInputOption=USER_ENTERED`,
    { method:'PUT', headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' }, body: JSON.stringify({ values: rows }) }
  );
  if(!writeRes.ok) throw new Error('Failed to write "' + title + '" (' + writeRes.status + ')');
}

function sheetDateStr(date){
  const y = date.getFullYear(), m = String(date.getMonth() + 1).padStart(2, '0'), d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function syncAttendanceSheets(token){
  const weekly = getWeeklyAggregates();
  await ensureAggregateSheet(token, 'Weekly Progress', ['Week Start', 'Week End', 'Days Attended', 'Total Load']);
  const weeklyRows = weekly.map(w => [
    sheetDateStr(w.periodStart), sheetDateStr(weekEndOf(w.periodStart)), w.attendance, Math.round(w.load)
  ]);
  await overwriteAggregateSheet(token, 'Weekly Progress', weeklyRows, 4);

  const monthly = getMonthlyAggregates();
  await ensureAggregateSheet(token, 'Monthly Progress', ['Month', 'Days Attended', 'Total Load']);
  const monthlyRows = monthly.map(m => [ monthLabel(m.periodStart), m.attendance, Math.round(m.load) ]);
  await overwriteAggregateSheet(token, 'Monthly Progress', monthlyRows, 3);

  const yearly = getYearlyAggregates();
  await ensureAggregateSheet(token, 'Yearly Progress', ['Year', 'Days Attended', 'Total Load']);
  const yearlyRows = yearly.map(y => [ yearLabel(y.periodStart), y.attendance, Math.round(y.load) ]);
  await overwriteAggregateSheet(token, 'Yearly Progress', yearlyRows, 3);
}

// Body Weight, unlike the three tabs above, isn't derived from workout
// history — bodyweightLog is its own independent source of truth, so this
// tab is both written here AND read back in restoreFromSheet(), whereas
// Weekly/Monthly/Yearly Progress are write-only (nothing to restore since
// they'd just be recomputed from history anyway).
//
// The Date column is written with a leading apostrophe to force Sheets to
// store it as literal text ("2026-08-16") instead of auto-converting it to
// a date serial — restore parses that text back directly, so it never
// depends on the spreadsheet's locale/date-display settings.
// It MERGES before writing: entries only in the Sheet (another device, or a
// cleared phone) are brought in first, so a sync can never erase them. This
// device wins where both have the same date, and dates deleted here are
// removed. Rows are written before the leftover ones are cleared, so a failed
// request never leaves the tab empty.
function parseSheetDate(value){
  if(typeof value === 'number'){ // typed by hand as a real date
    const d = new Date(Date.UTC(1899, 11, 30) + value * 86400000);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}-${String(d.getUTCDate()).padStart(2,'0')}`;
  }
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) ? String(value) : null;
}
async function syncBodyweightSheet(token){
  await ensureAggregateSheet(token, 'Body Weight', ['Date', 'Weight (KG)']);
  const readRes = await gfetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent("'Body Weight'!A2:B5000")}?valueRenderOption=UNFORMATTED_VALUE`,
    { headers:{ Authorization:'Bearer '+token } }
  );
  if(!readRes.ok) throw new Error('Could not read Body Weight (' + readRes.status + ')');
  const sheetRows = ((await readRes.json()).values) || [];

  const deleted = new Set(loadList(K_BW_DELETED));
  const have = new Set(bodyweightLog.map(e => dateKey(new Date(e.date))));
  const unrecognised = []; // something typed by hand — kept, not thrown away
  let added = 0;
  sheetRows.forEach(row => {
    if(!row.length || row.every(c => c === '')) return;
    const day = parseSheetDate(row[0]);
    const weight = parseFloat(row[1]);
    if(!day || !(weight > 0)){ unrecognised.push([row[0] ?? '', row[1] ?? '']); return; }
    if(have.has(day) || deleted.has(day)) return;
    const [y, m, d] = day.split('-').map(Number);
    bodyweightLog.push({ id: uid(), date: new Date(y, m - 1, d, 12).toISOString(), weight });
    have.add(day);
    added++;
  });
  if(added){ saveBodyweightLog(); renderBodyweight(); }

  const rows = [...bodyweightLog]
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .map(e => [ "'" + sheetDateStr(new Date(e.date)), e.weight ])
    .concat(unrecognised);
  const same = rows.length === sheetRows.length && rows.every((r, i) =>
    String(r[0]).replace(/^'/, '') === String(sheetRows[i][0] ?? '') && String(r[1]) === String(sheetRows[i][1] ?? ''));
  if(same) return;

  if(rows.length){
    const writeRes = await gfetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(`'Body Weight'!A2:B${rows.length + 1}`)}?valueInputOption=USER_ENTERED`,
      { method:'PUT', headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' }, body: JSON.stringify({ values: rows }) }
    );
    if(!writeRes.ok) throw new Error('Failed to write "Body Weight" (' + writeRes.status + ')');
  }
  if(sheetRows.length > rows.length){
    const clearRes = await gfetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(`'Body Weight'!A${rows.length + 2}:B5000`)}:clear`,
      { method:'POST', headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' } }
    );
    if(!clearRes.ok) throw new Error('Failed to tidy "Body Weight" (' + clearRes.status + ')');
  }
}

// Rest day notes have their own tab, merged exactly like Body Weight: read
// first, this device wins, deletions are applied, hand-typed rows are kept.
// Written as RAW so a note starting with "=" stays text.
const REST_NOTES_TAB = 'Rest Day Notes';
const REST_NOTES_HEADER = ['Date', 'Note', 'Sick Day'];
function isSickCell(value){ return /^(yes|sick|true)$/i.test(String(value ?? '').trim()); }
async function syncRestNotesSheet(token){
  if(!sheetMetaCache) await loadSheetMeta(token);
  if(sheetMetaCache[REST_NOTES_TAB] == null && !restDayKeys().length) return; // nothing to create it for
  await ensureAggregateSheet(token, REST_NOTES_TAB, REST_NOTES_HEADER);
  const readRes = await gfetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(`'${REST_NOTES_TAB}'!A2:C5000`)}?valueRenderOption=UNFORMATTED_VALUE`,
    { headers:{ Authorization:'Bearer '+token } }
  );
  if(!readRes.ok) throw new Error('Could not read rest day notes (' + readRes.status + ')');
  const sheetRows = ((await readRes.json()).values) || [];

  const deleted = new Set(loadList(K_REST_NOTES_DELETED));
  const local = new Set(restDayKeys());
  const unrecognised = [];
  let added = 0;
  sheetRows.forEach(row => {
    if(!row.length || row.every(c => c === '')) return;
    const day = parseSheetDate(row[0]);
    const note = cleanNote(row[1] ?? '', DAY_NOTE_MAX);
    const sick = isSickCell(row[2]);
    if(!day || (!note && !sick)){ unrecognised.push([row[0] ?? '', row[1] ?? '', row[2] ?? '']); return; }
    if(local.has(day) || deleted.has(day)) return;
    if(note) restNotes[day] = joinNotes(restNotes[day], note);
    if(sick) sickDays[day] = true;
    added++;
  });
  if(added) saveRestNotes();
  // A note for a day that has a workout moves into it — upload that too.
  const folded = foldRestNotes();
  if(folded) syncQueued = true;
  if(added || folded){ renderHistoryUnlessEditing(); renderCalendar(); }

  const rows = restDayKeys().sort().map(day => [day, restNotes[day] || '', sickDays[day] ? 'Yes' : '']).concat(unrecognised);
  const same = rows.length === sheetRows.length && rows.every((r, i) =>
    r.every((cell, c) => String(cell) === String(sheetRows[i][c] ?? '')));
  if(same) return;

  if(rows.length){
    const writeRes = await gfetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(`'${REST_NOTES_TAB}'!A1:C${rows.length + 1}`)}?valueInputOption=RAW`,
      // Header included: a tab made before sick days existed has no third heading.
      { method:'PUT', headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' }, body: JSON.stringify({ values: [REST_NOTES_HEADER, ...rows] }) }
    );
    if(!writeRes.ok) throw new Error('Failed to write rest day notes (' + writeRes.status + ')');
  }
  if(sheetRows.length > rows.length){
    const clearRes = await gfetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(`'${REST_NOTES_TAB}'!A${rows.length + 2}:C5000`)}:clear`,
      { method:'POST', headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' } }
    );
    if(!clearRes.ok) throw new Error('Failed to tidy rest day notes (' + clearRes.status + ')');
  }
}

// Only one sync runs at a time. Asking again while one is running doesn't
// start a second (which would write the same rows twice) — it runs once more
// afterwards, picking up whatever changed.
let syncInFlight = null;
let syncQueued = false;
let syncQueuedAlerts = false;
function syncAll(showAlerts){
  if(syncInFlight){
    syncQueued = true;
    syncQueuedAlerts = syncQueuedAlerts || !!showAlerts;
    return syncInFlight;
  }
  syncInFlight = (async () => {
    let alerts = showAlerts;
    do {
      syncQueued = false;
      await runSync(alerts);
      alerts = syncQueuedAlerts; syncQueuedAlerts = false;
    } while(syncQueued);
  })().finally(() => { syncInFlight = null; });
  return syncInFlight;
}

let rateRetryTimer = null;
function retrySyncLater(){
  clearTimeout(rateRetryTimer);
  rateRetryTimer = setTimeout(() => { if(userEmail && tokenLive()) syncAll(false); }, 65000);
}

async function runSync(showAlerts){
  const hasClientId = !!localStorage.getItem(K_CLIENT_ID);
  if(!hasClientId){
    if(showAlerts) alert('Add your Google Client ID in Settings first.');
    return;
  }
  if(!userEmail){
    if(showAlerts) alert('Sign in with Google in Settings first.');
    return;
  }
  try{
    await getValidToken(); // first, while still inside the tap that asked for this
    await withSheetLock(() => syncLocked(showAlerts));
  } catch(err){
    if(isRateLimit(err)) retrySyncLater();
    if(showAlerts){
      setSyncStatus('err', isAuthError(err)
        ? 'Couldn\'t reach Google just now — tap "Reconnect sync" in Settings, then try again. Your data is safe on this device.'
        : isRateLimit(err) ? 'Google is busy right now — this will retry by itself in about a minute.'
        : 'Sync failed: ' + err.message);
    }
  }
}

async function syncLocked(showAlerts){
  const who = userEmail;
  if(!who) return;
  const token = await getValidToken();
  if(!spreadsheetId) await ensureSpreadsheet();
  await processPendingDeletesLocked();

  const pending = history.filter(h => !h.synced);
  let failed = 0;
  for(const entry of pending){
    if(userEmail !== who) return;
    if(!history.includes(entry)) continue; // deleted while we were busy
    const rev = entry.rev || 0;
    try{
      await resyncEntryToSheet(token, entry);
      if((entry.rev || 0) === rev) entry.synced = true;
      else syncQueued = true; // changed while uploading — send the new version too
    } catch(e){
      if(isRateLimit(e)) throw e; // stop hammering; retried in a minute
      failed++;
    }
    saveHistory();
  }
  if(pending.length) renderHistoryUnlessEditing();
  if(userEmail !== who) return;

  // Best-effort: the summary tabs and settings. Failure here shouldn't fail the
  // whole sync — the workouts above already synced, and the next sync retries.
  // A device with no history never blanks the summary tabs.
  const steps = [];
  if(history.length) steps.push(syncAttendanceSheets);
  steps.push(syncBodyweightSheet, syncRestNotesSheet, syncDisplayNameToSheet, syncWeightUnitToSheet, migrateAllDateSheets);
  for(const step of steps){
    if(userEmail !== who) return;
    try{ await step(token); }
    catch(e){ if(isRateLimit(e)){ retrySyncLater(); break; } /* retried next sync */ }
  }

  refreshSyncBadge();
  if(showAlerts){
    if(failed === 0) setSyncStatus('ok', pending.length ? 'Synced successfully.' : 'Already up to date.');
    else setSyncStatus('err', `${failed} entr${failed===1?'y':'ies'} failed to sync.`);
  }
}
sheetSyncNow.addEventListener('click', () => syncAll(true));

restoreFromSheetBtn.addEventListener('click', async () => {
  if(!confirm('Rebuild workout history, body weight log and rest day notes from your Google Sheet? Anything already saved on this phone stays untouched — this only adds what is found in the Sheet and isn\'t here yet.')) return;
  restoreFromSheetBtn.disabled = true;
  const originalText = restoreFromSheetBtn.textContent;
  restoreFromSheetBtn.textContent = 'Restoring…';
  try{
    const summary = describeRestore(await restoreFromSheet());
    setSyncStatus('ok', summary ? `Restored ${summary} from Sheet.` : 'Nothing new to restore — already up to date.');
    refreshSyncBadge();
  } catch(err){
    setSyncStatus('err', isAuthError(err)
      ? 'Couldn\'t reach Google just now — tap "Reconnect sync" in Settings, then try again. Your data is safe on this device.'
      : 'Restore failed: ' + err.message);
  } finally {
    restoreFromSheetBtn.disabled = false;
    restoreFromSheetBtn.textContent = originalText;
  }
});

// Google's script loads on its own schedule — on a slow connection well after
// the app has started. Keep checking (often at first, then every few seconds)
// instead of giving up, or sync would stay off until the next reload.
(function waitForGis(tries){
  if(window.google && google.accounts && google.accounts.oauth2){ initTokenClientIfReady(); return; }
  setTimeout(() => waitForGis(tries + 1), tries < 25 ? 200 : 3000);
})(0);
// Opened offline, the script never downloaded at all — fetch it when back online.
window.addEventListener('online', () => {
  if(window.google && google.accounts && google.accounts.oauth2) return;
  const script = document.createElement('script');
  script.src = 'https://accounts.google.com/gsi/client';
  script.async = true;
  document.head.appendChild(script);
});

// ---------- Service worker (installable PWA) ----------
if('serviceWorker' in navigator){
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

// ---------- Init ----------
history = mergeHistoryByDay(history); // one-time cleanup for any pre-existing same-day duplicates
saveHistory();
// Each step runs on its own so one bad piece of saved data can only break
// its own section — never the whole app (a throw here would leave the splash
// logo up forever).
[
  () => { if(current.exercises.length === 0){ addExercise(false); } else { renderExercises(); } },
  renderHistory,
  renderCalendar,
  renderProgress,
  renderAttendance,
  renderBodyweight,
  updateAuthUI
].forEach(step => { try{ step(); } catch(err){ console.error('Startup step failed:', err); } });
try{ flushStalePendingDeletes(); } catch(err){ console.error('Startup cleanup failed:', err); } // clean up anything left over from a session that closed early

// Splash screen: shown for ~2s on every open, then fades out.
setTimeout(() => {
  const splash = document.getElementById('splashScreen');
  if(splash) splash.classList.add('hide');
}, 1500);
