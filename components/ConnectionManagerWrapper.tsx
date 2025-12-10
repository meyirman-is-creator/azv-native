import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ConnectionListener, ConnectionMonitorService, ConnectionStatus } from '../services/ConnectionMonitorService';
import { ConnectionErrorScreen } from './ConnectionErrorScreen';
import { ManualCarLockScreen } from './ManualCarLockScreen';
import { AppConstants } from '../constants/AppConstants';

export type ScreenType = 'webview' | 'connection-error' | 'manual-instructions';

interface ConnectionManagerWrapperProps {
  children: React.ReactNode;
  onWebViewReload?: () => void;
}

export const ConnectionManagerWrapper: React.FC<ConnectionManagerWrapperProps> = ({
  children,
  onWebViewReload,
}) => {
  const [currentScreen, setCurrentScreen] = useState<ScreenType>('webview');
  const [connectionMonitor] = useState(() => ConnectionMonitorService.getInstance());
  const [isRetrying, setIsRetrying] = useState(false);
  const [isConnected, setIsConnected] = useState(true);
  const [initialCheckDone, setInitialCheckDone] = useState(false);

  // Connection status listener
  const connectionListener: ConnectionListener = React.useMemo(() => ({
    onConnectionChange: (status: ConnectionStatus) => {
      console.log('Connection status changed:', status);
      
      // Update connection state
      setIsConnected(status.isConnected);
      
      // Only show connection error screen during initial app load and if enabled
      const isInitialLoad = connectionMonitor.isInitialAppLoad();
      console.log('🔧 Connection change - Initial load:', isInitialLoad, 'Connected:', status.isConnected);
      
      // Show connection error screen only on initial load if connection is slow (>5 seconds) or failed
      if (isInitialLoad && (!status.isConnected || (status.loadingTime && status.loadingTime > 5000))) {
        console.log('Showing connection error screen due to slow/failed connection during initial load');
        setCurrentScreen('connection-error');
      } else if (status.isConnected && status.loadingTime && status.loadingTime <= 5000) {
        // Connection is good, go back to webview
        setCurrentScreen('webview');
      }
    },
  }), [connectionMonitor]);

  useEffect(() => {
    // Add connection listener
    connectionMonitor.addListener(connectionListener);

    // Set threshold to 5 seconds (5000ms) 
    connectionMonitor.setSlowConnectionThreshold(5000);

    return () => {
      connectionMonitor.removeListener(connectionListener);
    };
  }, [connectionMonitor, connectionListener]);

  // Initial connectivity check on mount
  useEffect(() => {
    const checkInitialConnection = async () => {
      if (initialCheckDone) return;
      
      console.log('🚀 Performing initial connectivity check...');
      const frontendUrl = AppConstants.baseUrl;
      const backendUrl = AppConstants.apiBaseUrl;
      
      const results = await connectionMonitor.checkInitialConnectivity(frontendUrl, backendUrl);
      
      setInitialCheckDone(true);
      
      if (!results.frontendOk || !results.backendOk) {
        console.log('❌ Initial check failed:', results);
        setCurrentScreen('connection-error');
      } else {
        console.log('✅ Initial check passed:', results);
      }
    };
    
    checkInitialConnection();
  }, [connectionMonitor, initialCheckDone]);

  const handleTryAgain = useCallback(async () => {
    console.log('Try again pressed, testing frontend and backend connections...');
    setIsRetrying(true);
    
    try {
      const frontendUrl = AppConstants.baseUrl;
      const backendUrl = AppConstants.apiBaseUrl;
      
      console.log('🔄 Testing connections to:');
      console.log('  Frontend:', frontendUrl);
      console.log('  Backend:', backendUrl);
      
      // Check both frontend and backend
      const results = await connectionMonitor.checkInitialConnectivity(frontendUrl, backendUrl);
      
      if (results.frontendOk && results.backendOk) {
        console.log('✅ Both frontend and backend connections successful, reloading WebView');
        // Re-enable error screen for future loads and reset connection state
        connectionMonitor.setShouldShowErrorOnTimeout(true);
        connectionMonitor.reset();
        setCurrentScreen('webview');
        onWebViewReload?.();
      } else {
        console.log('❌ Connection test failed:', {
          frontend: results.frontendOk ? '✅' : '❌',
          backend: results.backendOk ? '✅' : '❌',
        });
        // Stay on connection error screen
      }
      
    } catch (error) {
      console.log('❌ Connection test failed:', error);
      // Stay on connection error screen - user can try again
    } finally {
      setIsRetrying(false);
    }
  }, [connectionMonitor, onWebViewReload]);

  const handleManualInstructions = useCallback(() => {
    console.log('Manual instructions pressed');
    setCurrentScreen('manual-instructions');
  }, []);


  const handleBackToError = useCallback(() => {
    console.log('Back to connection error screen');
    setCurrentScreen('connection-error');
  }, []);


  // Public methods to control screens externally
  const showConnectionError = useCallback(() => {
    setCurrentScreen('connection-error');
  }, []);

  const showManualInstructions = useCallback(() => {
    setCurrentScreen('manual-instructions');
  }, []);

  const showWebView = useCallback(() => {
    setCurrentScreen('webview');
  }, []);

  // Expose methods to parent components if needed
  React.useEffect(() => {
    // You can expose these methods to global scope or pass them up if needed
    (global as any).connectionManager = {
      showConnectionError,
      showManualInstructions,
      showWebView,
      getConnectionStatus: () => connectionMonitor.getConnectionStatus(),
      isConnected,
      isOnErrorScreen: currentScreen === 'connection-error',
    };
  }, [showConnectionError, showManualInstructions, showWebView, connectionMonitor, isConnected, currentScreen]);

  if (currentScreen === 'connection-error') {
    return (
      <View style={styles.container}>
        <ConnectionErrorScreen
          onTryAgain={handleTryAgain}
          onManualInstructions={handleManualInstructions}
          isRetrying={isRetrying}
        />
      </View>
    );
  }

  if (currentScreen === 'manual-instructions') {
    return (
      <View style={styles.container}>
        <ManualCarLockScreen
          onBack={handleBackToError}
        />
      </View>
    );
  }

  // Default: show webview
  return (
    <View style={styles.container}>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

export default ConnectionManagerWrapper;
