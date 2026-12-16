import { router } from 'expo-router';
import { Paywall } from '../../components/Paywall';
import { useData } from '../../data/store';
import { startExampleHome } from '../../data/setupFlow';

/** UX 1.3: subscribe → the example home with the «ابدأ الإعداد» gate. */
export default function Subscribe() {
  const { db, refresh } = useData();
  return (
    <Paywall
      mode="onboarding"
      onActive={async () => {
        await startExampleHome(db);
        refresh();
        router.replace('/');
      }}
    />
  );
}
