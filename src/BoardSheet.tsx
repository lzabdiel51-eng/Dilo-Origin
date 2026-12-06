import type { PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Modal, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from './theme';

export const boardOrientations = ['portrait', 'portrait-upside-down', 'landscape-left', 'landscape-right'] as const;

export function BoardSheet({ children, onClose }: PropsWithChildren<{ onClose: () => void }>) {
  return (
    <Modal transparent visible animationType="none" supportedOrientations={[...boardOrientations]} onRequestClose={onClose}>
      <SafeAreaView style={styles.overlay}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.frame}>
          <View style={styles.sheet} accessibilityViewIsModal>{children}</View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#2B344069', justifyContent: 'flex-end', paddingHorizontal: 8, paddingBottom: 6 },
  frame: { width: '100%', height: '94%', maxWidth: 700, alignSelf: 'center' },
  sheet: { flex: 1, overflow: 'hidden', borderRadius: 20, backgroundColor: colors.background },
});
