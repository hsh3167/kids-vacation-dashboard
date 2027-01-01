/**
 * Real-time multi-device sync via Firebase Auth (Google Sign-In) + Firestore Enterprise.
 * Uses official modular Firebase Web SDK v11 ESM modules so it runs directly on GitHub Pages.
 */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js';

export const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
});

const DEVICE_ID = `dev_${Math.random().toString(36).slice(2, 10)}`;

let app = null;
let auth = null;
let db = null;
let currentUser = null;
let boardUnsub = null;
let hasExistingDoc = false;
let initPromise = null;

export function handleFirestoreError(error, operationType, path) {
  const u = auth?.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid || null,
      email: u?.email || null,
      emailVerified: u?.emailVerified ?? null,
      isAnonymous: u?.isAnonymous ?? null,
      tenantId: u?.tenantId || null,
      providerInfo:
        u?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function initFirebaseSync({ onStatusChange, onRemoteState }) {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    try {
      const res = await fetch('./firebase-applet-config.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('firebase-applet-config.json not found');
      const firebaseConfig = await res.json();

      app = initializeApp(firebaseConfig);
      auth = getAuth(app);
      db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

      onAuthStateChanged(auth, (user) => {
        if (boardUnsub) {
          boardUnsub();
          boardUnsub = null;
        }
        currentUser = user;
        hasExistingDoc = false;

        if (!user) {
          onStatusChange?.({ connected: false, syncing: false, user: null, error: null });
          return;
        }

        const path = `vacationBoards/${user.uid}`;
        const boardRef = doc(db, 'vacationBoards', user.uid);
        onStatusChange?.({ connected: true, syncing: true, user, error: null });

        // Attach real-time listener strictly inside onAuthStateChanged
        boardUnsub = onSnapshot(
          boardRef,
          (snap) => {
            if (snap.exists()) {
              hasExistingDoc = true;
              const data = snap.data();
              onStatusChange?.({ connected: true, syncing: false, user, error: null });

              if (data.updatedByDevice !== DEVICE_ID && typeof data.stateJson === 'string') {
                try {
                  const remoteState = JSON.parse(data.stateJson);
                  onRemoteState?.(remoteState, { exists: true });
                } catch {
                  // Ignore malformed remote JSON
                }
              }
            } else {
              hasExistingDoc = false;
              onStatusChange?.({ connected: true, syncing: false, user, error: null });
              onRemoteState?.(null, { exists: false });
            }
          },
          (err) => {
            onStatusChange?.({
              connected: false,
              syncing: false,
              user,
              error: err instanceof Error ? err.message : String(err),
            });
            try {
              handleFirestoreError(err, OperationType.GET, path);
            } catch {
              // Error already logged as structured JSON
            }
          }
        );
      });

      return true;
    } catch (err) {
      console.warn('Firebase offline/unavailable, continuing with localStorage:', err);
      onStatusChange?.({ connected: false, syncing: false, user: null, offline: true, error: null });
      return false;
    }
  })();
  return initPromise;
}

export async function signInWithGoogleForSync() {
  if (!auth) {
    throw new Error('클라우드 동기화 모듈을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.');
  }

  // Normalize 127.0.0.1 to localhost before signInWithPopup (Firebase Auth pre-authorizes localhost, not 127.0.0.1)
  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === '127.0.0.1') {
    standaloneUrl.hostname = 'localhost';
    window.location.replace(standaloneUrl.toString());
    return null;
  }

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutFromSync() {
  if (!auth) return;
  await signOut(auth);
}

export function getSyncUser() {
  return currentUser;
}

export async function pushBoardStateToCloud(stateObj) {
  if (!db || !currentUser) return false;
  const uid = currentUser.uid;
  const path = `vacationBoards/${uid}`;
  const boardRef = doc(db, 'vacationBoards', uid);

  const stateJson = JSON.stringify(stateObj);
  if (stateJson.length > 145000) {
    throw new Error('저장 데이터 크기가 제한(145KB)을 초과했습니다.');
  }

  const childName = String(stateObj?.config?.childName || '한서준').slice(0, 30);
  const vacationTitle = String(stateObj?.config?.vacationTitle || '겨울방학 학습 루틴').slice(0, 60);
  const totalStarsEarned = Math.min(10000, Math.max(0, Number(stateObj?.totalStarsEarned) || 0));
  const availableStars = Math.min(10000, Math.max(0, Number(stateObj?.availableStars) || 0));

  try {
    if (!hasExistingDoc) {
      const existingSnap = await getDoc(boardRef);
      if (existingSnap.exists()) {
        hasExistingDoc = true;
      }
    }

    if (hasExistingDoc) {
      // Use updateDoc omitting immutable ownerId & createdAt to prevent timestamp races
      await updateDoc(boardRef, {
        childName,
        vacationTitle,
        totalStarsEarned,
        availableStars,
        stateJson,
        updatedByDevice: DEVICE_ID,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(boardRef, {
        ownerId: uid,
        childName,
        vacationTitle,
        totalStarsEarned,
        availableStars,
        stateJson,
        updatedByDevice: DEVICE_ID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      hasExistingDoc = true;
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, hasExistingDoc ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}
