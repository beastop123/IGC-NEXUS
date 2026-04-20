import { auth } from "./firebase";

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo, null, 2));
  
  // Map technical errors to user-friendly messages
  let userMessage = "An unexpected error occurred. Please try again.";
  const errorMessage = errInfo.error.toLowerCase();

  if (errorMessage.includes("permission-denied") || errorMessage.includes("insufficient permissions")) {
    userMessage = "Access Denied: You don't have permission to perform this action.";
  } else if (errorMessage.includes("not-found")) {
    userMessage = "The requested resource was not found.";
  } else if (errorMessage.includes("already-exists")) {
    userMessage = "This record already exists.";
  } else if (errorMessage.includes("unauthenticated")) {
    userMessage = "Session expired. Please log in again.";
  } else if (errorMessage.includes("quota-exceeded")) {
    userMessage = "System limit reached. Please try again later.";
  } else if (errorMessage.includes("unavailable")) {
    userMessage = "Service is temporarily unavailable. Please check your connection.";
  }

  const enhancedError = new Error(userMessage);
  (enhancedError as any).details = errInfo;
  throw enhancedError;
}

export function getFriendlyAuthError(error: any): string {
  const code = error?.code || "";
  console.error("Auth Error:", error);

  switch (code) {
    case "auth/popup-blocked":
      return "Login popup was blocked by your browser. Please allow popups for this site.";
    case "auth/popup-closed-by-user":
      return "Login window was closed before completion. Please try again.";
    case "auth/cancelled-via-interactive-request":
      return "Login was cancelled. Please try again.";
    case "auth/network-request-failed":
      return "Network error. Please check your internet connection.";
    case "auth/user-disabled":
      return "This account has been disabled.";
    case "auth/operation-not-allowed":
      return "Google Sign-In is not enabled for this project.";
    default:
      return error.message || "Authentication failed. Please try again.";
  }
}
