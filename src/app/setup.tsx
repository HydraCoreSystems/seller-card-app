import { useLocalSearchParams } from 'expo-router';
import SetupWalk from '../screens/SetupWalk';

/** The setup walk. No parameters is the first launch walk; mode replay reruns it from the profile. */
export default function SetupScreen() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  return <SetupWalk mode={mode === 'replay' ? 'replay' : 'first'} />;
}
