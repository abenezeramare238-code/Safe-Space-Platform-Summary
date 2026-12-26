import { Tutorial } from '@/components/tutorial';
import { Screen } from '@/components/ui';
import { goBack } from '@/lib/go-back';

export default function TutorialScreen() {
  return <Screen nav={false}><Tutorial onDone={goBack} /></Screen>;
}
