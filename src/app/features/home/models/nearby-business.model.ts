export interface NearbyBusiness {
  id: number;
  placeId: number; // ID del atractivo turístico cercano (ej. 101 para Cueva de las Lechuzas)
  name: string;
  category: 'Hotel' | 'Restaurante' | 'Artesanía' | 'Transporte';
  distanceText: string; // Ej: 'A 5 min del lugar', 'A 300m de la entrada'
  shortDescription: string;
  imageUrl: string;
  rating: number;
  priceRange: string; // Ej: 'S/. 25 - S/. 60'
  whatsappNumber: string;
  isSponsored: boolean;
}