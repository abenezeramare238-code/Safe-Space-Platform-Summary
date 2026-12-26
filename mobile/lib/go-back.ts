import { router, type Href } from 'expo-router';
import { previous } from './trail';

export const goBack = () => router.dismissTo(previous() as Href);
