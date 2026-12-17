export interface PagedResultDto<T> {
  items: T[];
  totalItems: number;
  pageNumber: number;
  totalPages: number;
}

export interface BusinessCategoryLookupDto {
  idBusinessCategory: number;
  name: string;
}

export interface RegisterBusinessCategoryRequestDto {
  name: string;
}

export interface UpdateBusinessCategoryRequestDto {
  idBusinessCategory: number;
  name: string;
}

export interface RegisterBusinessRequestDto {
  name: string;
  shortDescription?: string | null;
  imageBase64?: string | null;
  address?: string | null;
  whatsappNumber: string;
  state: boolean;
  linkGoogleMaps?: string | null;
  ownerName: string;
  monthlyFee: number;
  startDate: string;          // 'YYYY-MM-DD'
  endDate?: string | null;    // 'YYYY-MM-DD' o null
  idBusinessCategory: number;
  placeIds: number[];
}

export interface UpdateBusinessRequestDto extends RegisterBusinessRequestDto {
  idBusiness: number;
}

export interface BusinessDetailsDto {
  idBusiness: number;
  name: string;
  shortDescription?: string | null;
  imageUrl?: string | null;
  address?: string | null;
  whatsappNumber: string;
  state: boolean;
  linkGoogleMaps?: string | null;
  ownerName: string;
  monthlyFee: number;
  startDate: string;          // 'YYYY-MM-DD' o ISO string
  endDate?: string | null;    // 'YYYY-MM-DD' o null
  idBusinessCategory: number;
  categoryName: string;
  linkedPlaceIds: number[];
  linkedPlaceNames: string[];
}

export interface BusinessFilterRequestDto {
  searchTerm?: string;
  idBusinessCategory?: number | null;
  state?: boolean | null;
  pageNumber: number;
  pageSize: number;
}

export interface CategoryChartItemDto {
  categoryName: string;
  count: number;
}

export interface PublicityAnalyticsDto {
  totalSponsors: number;
  activeCampaigns: number;
  inactiveCampaigns: number;
  monthlyRevenueActive: number;
  byCategory: CategoryChartItemDto[];
}

export interface PublicityInitialDataDto {
  categories: BusinessCategoryLookupDto[];
  analytics: PublicityAnalyticsDto;
  businesses: PagedResultDto<BusinessDetailsDto>;
}