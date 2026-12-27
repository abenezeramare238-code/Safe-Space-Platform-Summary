import type { ImageSourcePropType } from 'react-native';

/** Every icon in looks.json. Metro needs each file by name. */
export const PICTURES: Record<string, ImageSourcePropType> = {
  gray: require('../assets/looks/gray.png'), blue: require('../assets/looks/blue.png'), green: require('../assets/looks/green.png'), orange: require('../assets/looks/orange.png'), percent: require('../assets/looks/percent.png'), signs: require('../assets/looks/signs.png'),
  camera1: require('../assets/looks/camera1.png'), camera2: require('../assets/looks/camera2.png'),
  scanner1: require('../assets/looks/scanner1.png'), scanner2: require('../assets/looks/scanner2.png'),
  game1: require('../assets/looks/game1.png'), game2: require('../assets/looks/game2.png'),
  music1: require('../assets/looks/music1.png'), music2: require('../assets/looks/music2.png'),
  weather1: require('../assets/looks/weather1.png'), weather2: require('../assets/looks/weather2.png'),
  notes1: require('../assets/looks/notes1.png'), notes2: require('../assets/looks/notes2.png'),
  light1: require('../assets/looks/light1.png'), light2: require('../assets/looks/light2.png'),
  clock1: require('../assets/looks/clock1.png'), clock2: require('../assets/looks/clock2.png'),
};
