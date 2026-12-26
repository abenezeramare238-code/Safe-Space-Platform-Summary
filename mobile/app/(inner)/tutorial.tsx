import { router } from 'expo-router';
import { Tutorial } from '@/components/tutorial';
import { Screen } from '@/components/ui';

export default function TutorialScreen() {
  return <Screen nav={false}><Tutorial onDone={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} /></Screen>;
}
