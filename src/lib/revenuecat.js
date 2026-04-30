import Purchases from "@revenuecat/purchases-js";

// RevenueCat configuration
let isConfigured = false;

export const configureRevenueCat = async (userId) => {
  try {
    if (!isConfigured) {
      // TODO: Replace with your actual RevenueCat API key
      // Get this from RevenueCat Dashboard > Apps > API Keys
      const apiKey = process.env.VITE_REVENUECAT_API_KEY || "YOUR_REVENUECAT_API_KEY";
      
      if (apiKey === "YOUR_REVENUECAT_API_KEY") {
        console.warn("RevenueCat API key not configured. Please set VITE_REVENUECAT_API_KEY environment variable.");
        return false;
      }
      
      await Purchases.configure(apiKey, userId);
      isConfigured = true;
    }
    return true;
  } catch (error) {
    console.error("RevenueCat configuration error:", error);
    return false;
  }
};

// Check if user has Pro subscription
export const checkProAccess = async () => {
  try {
    if (!isConfigured) {
      console.warn("RevenueCat not configured");
      return false;
    }
    
    const customerInfo = await Purchases.getSharedInstance().getCustomerInfo();
    return customerInfo.entitlements.active["pro"] !== undefined;
  } catch (error) {
    console.error("RevenueCat entitlement check error:", error);
    return false;
  }
};

// Alias for backward compatibility
export const checkEntitlements = checkProAccess;

// Get available offerings/packages
export const getOfferings = async () => {
  try {
    if (!isConfigured) {
      throw new Error("RevenueCat not configured");
    }
    
    const offerings = await Purchases.getSharedInstance().getOfferings();
    return offerings.current;
  } catch (error) {
    console.error("RevenueCat offerings error:", error);
    return null;
  }
};

// Purchase a package
export const purchasePackage = async (rcPackage) => {
  try {
    if (!isConfigured) {
      throw new Error("RevenueCat not configured");
    }
    
    const { customerInfo } = await Purchases.getSharedInstance().purchase({ rcPackage });
    return customerInfo.entitlements.active["pro"] !== undefined;
  } catch (error) {
    console.error("RevenueCat purchase error:", error);
    return false;
  }
};

// Restore purchases
export const restorePurchases = async () => {
  try {
    if (!isConfigured) {
      throw new Error("RevenueCat not configured");
    }
    
    const customerInfo = await Purchases.getSharedInstance().restorePurchases();
    return customerInfo.entitlements.active["pro"] !== undefined;
  } catch (error) {
    console.error("RevenueCat restore error:", error);
    return false;
  }
};

// Get customer info
export const getCustomerInfo = async () => {
  try {
    if (!isConfigured) {
      throw new Error("RevenueCat not configured");
    }
    
    return await Purchases.getSharedInstance().getCustomerInfo();
  } catch (error) {
    console.error("RevenueCat customer info error:", error);
    return null;
  }
};

// Premium feature gates
export const useProFeature = (feature, fallback) => {
  return async (...args) => {
    const hasProAccess = await checkProAccess();
    if (hasProAccess) {
      return await feature(...args);
    } else {
      return fallback ? await fallback(...args) : null;
    }
  };
};

// Subscription status listener
export const subscribeToEntitlements = (callback) => {
  if (!isConfigured) {
    console.warn("RevenueCat not configured");
    return () => {};
  }
  
  return Purchases.getSharedInstance().setUpdatedCustomerInfoListener((customerInfo) => {
    const hasProAccess = customerInfo.entitlements.active["pro"] !== undefined;
    callback(hasProAccess);
  });
};

export default {
  configureRevenueCat,
  checkProAccess,
  checkEntitlements,
  getOfferings,
  purchasePackage,
  restorePurchases,
  getCustomerInfo,
  useProFeature,
  subscribeToEntitlements
};