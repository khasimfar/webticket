import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { CustomerProfile, UserAccount, UserRole } from '../types/models';

const BOOTSTRAP_ADMIN_EMAIL = 'admin@anamnetworks.com';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  userAccount: UserAccount | null;
  customerProfile: CustomerProfile | null;
  role: UserRole | null;
  isEmailVerified: boolean;
  loginWithEmail: (email: string, password: string) => Promise<UserRole>;
  registerWithEmail: (params: {
    displayName: string;
    email: string;
    password: string;
    phone: string;
  }) => Promise<void>;
  loginWithGoogle: () => Promise<UserRole>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshUserProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);

  const syncUserDocument = useCallback(async (fbUser: User, extraPhone?: string): Promise<UserAccount | null> => {
    if (!fbUser.emailVerified) {
      return null;
    }

    const userRef = doc(db, 'users', fbUser.uid);
    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const data = snap.data() as UserAccount;
        setUserAccount({ ...data, id: snap.id });
        // Also fetch customer profile if present
        try {
          const profSnap = await getDoc(doc(db, 'customerProfiles', fbUser.uid));
          if (profSnap.exists()) {
            setCustomerProfile({ id: profSnap.id, ...(profSnap.data() as CustomerProfile) });
          }
        } catch {
          // Non-customer or not created yet
        }
        return data;
      }

      const email = (fbUser.email || '').toLowerCase();
      const assignedRole =
        email === BOOTSTRAP_ADMIN_EMAIL ? UserRole.ADMIN : UserRole.CUSTOMER;
      const newUser: UserAccount = {
        uid: fbUser.uid,
        email,
        displayName: (fbUser.displayName || email.split('@')[0] || 'User').slice(0, 120),
        phone: extraPhone || fbUser.phoneNumber || '',
        role: assignedRole,
        isActive: true,
        fcmTokens: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: fbUser.uid,
        updatedBy: fbUser.uid,
      };
      await setDoc(userRef, newUser);

      if (assignedRole === UserRole.CUSTOMER) {
        const profPayload: CustomerProfile = {
          userId: fbUser.uid,
          fullName: newUser.displayName,
          email,
          phone: newUser.phone || '0000000000',
          customerType: 'residential',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: fbUser.uid,
          updatedBy: fbUser.uid,
        };
        await setDoc(doc(db, 'customerProfiles', fbUser.uid), profPayload);
        setCustomerProfile({ ...profPayload, id: fbUser.uid });
      }

      setUserAccount({ ...newUser, id: fbUser.uid });
      return newUser;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${fbUser.uid}`);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setUserAccount(null);
        setCustomerProfile(null);
        setAuthReady(true);
        return;
      }
      try {
        if (fbUser.emailVerified) {
          await syncUserDocument(fbUser);
        } else {
          setUserAccount(null);
          setCustomerProfile(null);
        }
      } catch (err) {
        console.error('Failed syncing user account:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, [syncUserDocument]);

  const loginWithEmail = async (email: string, password: string): Promise<UserRole> => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    setFirebaseUser(cred.user);
    if (!cred.user.emailVerified) {
      throw new Error('EMAIL_NOT_VERIFIED');
    }
    const account = await syncUserDocument(cred.user);
    return account?.role || UserRole.CUSTOMER;
  };

  const registerWithEmail = async (params: {
    displayName: string;
    email: string;
    password: string;
    phone: string;
  }): Promise<void> => {
    const cred = await createUserWithEmailAndPassword(
      auth,
      params.email.trim(),
      params.password
    );
    await updateProfile(cred.user, { displayName: params.displayName.trim() });
    await sendEmailVerification(cred.user);
    setFirebaseUser(cred.user);
  };

  const loginWithGoogle = async (): Promise<UserRole> => {
    const cred = await signInWithPopup(auth, googleProvider);
    setFirebaseUser(cred.user);
    const account = await syncUserDocument(cred.user);
    return account?.role || UserRole.CUSTOMER;
  };

  const sendPasswordReset = async (email: string): Promise<void> => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerificationEmail = async (): Promise<void> => {
    if (!auth.currentUser) throw new Error('Not signed in');
    await sendEmailVerification(auth.currentUser);
  };

  const refreshUserProfile = async (): Promise<void> => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const updated = auth.currentUser;
    setFirebaseUser(updated);
    if (updated.emailVerified) {
      await syncUserDocument(updated);
    }
  };

  const logout = async (): Promise<void> => {
    await signOut(auth);
    setUserAccount(null);
    setCustomerProfile(null);
  };

  const role: UserRole | null = userAccount?.role ?? null;
  const isEmailVerified = Boolean(firebaseUser?.emailVerified);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        userAccount,
        customerProfile,
        role,
        isEmailVerified,
        loginWithEmail,
        registerWithEmail,
        loginWithGoogle,
        sendPasswordReset,
        resendVerificationEmail,
        refreshUserProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
