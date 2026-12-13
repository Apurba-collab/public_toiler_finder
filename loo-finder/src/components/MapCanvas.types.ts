import { Coordinates, ToiletWithDistance } from '../types';

export interface MapCanvasProps {
  center: Coordinates | null;
  userLocation: Coordinates | null;
  toilets: ToiletWithDistance[];
  selectedToiletId: string | null;
  onSelectToilet: (toilet: ToiletWithDistance) => void;
  routeTarget?: ToiletWithDistance | null;
}
