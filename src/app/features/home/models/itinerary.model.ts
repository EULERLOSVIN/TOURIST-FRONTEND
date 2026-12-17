export interface ItineraryItemDto {
  idItineraryItem: number;
  idItineraryDay: number;
  idItinerary: number;
  idPlace: number;
  placeTitle: string;
  ubication: string;
  imageUrl?: string | null;
  costAdult: number;
  itemOrder: number;
  startTime?: string | null;
  endTime?: string | null;
}

export interface ItineraryDayDto {
  idItineraryDay: number;
  idItinerary: number;
  dayNumber: number;
  date: string;
  lodgingName: string;
  breakfastPlace: string;
  lunchPlace: string;
  dinnerPlace: string;
  items: ItineraryItemDto[];
}

export interface ItineraryDetailsDto {
  idItinerary: number;
  idAccount: number;
  title: string;
  startDate: string;
  endDate: string;
  creationDate: string;
  days: ItineraryDayDto[];
}

export interface UpdateItineraryHeaderRequestDto {
  idItinerary: number;
  idAccount: number;
  title: string;
  startDate: string;
  endDate: string;
}

export interface AddItineraryDayRequestDto {
  idItinerary: number;
  idAccount: number;
  dayNumber: number;
  date?: string | null;
}

export interface UpdateDayLogisticsRequestDto {
  idItineraryDay: number;
  idAccount: number;
  lodgingName?: string | null;
  breakfastPlace?: string | null;
  lunchPlace?: string | null;
  dinnerPlace?: string | null;
}

export interface ApplyLodgingAllDaysRequestDto {
  idItinerary: number;
  idAccount: number;
  lodgingName?: string | null;
}

export interface AddItineraryItemRequestDto {
  idItineraryDay: number;
  idAccount: number;
  idPlace: number;
  startTime?: string | null;
  endTime?: string | null;
}

export interface UpdateItemScheduleRequestDto {
  idItineraryItem: number;
  idAccount: number;
  startTime?: string | null;
  endTime?: string | null;
}

export interface ReorderItineraryItemsRequestDto {
  idItineraryDay: number;
  idAccount: number;
  orderedItemIds: number[];
}