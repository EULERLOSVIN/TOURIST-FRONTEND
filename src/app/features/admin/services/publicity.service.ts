import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environment/environment';
import { Result } from '../../../shared/models/result.model';
import {
  BusinessCategoryLookupDto,
  BusinessDetailsDto,
  BusinessFilterRequestDto,
  PagedResultDto,
  PublicityAnalyticsDto,
  PublicityInitialDataDto,
  RegisterBusinessCategoryRequestDto,
  RegisterBusinessRequestDto,
  UpdateBusinessCategoryRequestDto,
  UpdateBusinessRequestDto
} from '../models/publicity.model';

@Injectable({
  providedIn: 'root'
})
export class PublicityService {
  private readonly apiUrl = `${environment.apiUrl}/Publicity`;

  constructor(private readonly http: HttpClient) { }

  // ==========================================
  // ⚡ CARGA INICIAL CONSOLIDADA
  // ==========================================

  /**
   * Carga categorías, analítica y primera página de comercios en una sola petición
   */
  getInitialData(filters: Partial<BusinessFilterRequestDto> = {}): Observable<Result<PublicityInitialDataDto>> {
    const pageNumber = filters.pageNumber && filters.pageNumber > 0 ? filters.pageNumber : 1;
    const pageSize = filters.pageSize && filters.pageSize > 0 ? filters.pageSize : 10;

    let params = new HttpParams()
      .set('pageNumber', pageNumber.toString())
      .set('pageSize', pageSize.toString());

    if (filters.searchTerm && filters.searchTerm.trim() !== '') {
      params = params.set('searchTerm', filters.searchTerm.trim());
    }

    if (filters.idBusinessCategory && filters.idBusinessCategory > 0) {
      params = params.set('idBusinessCategory', filters.idBusinessCategory.toString());
    }

    if (filters.state !== null && filters.state !== undefined) {
      params = params.set('state', filters.state.toString());
    }

    return this.http.get<Result<PublicityInitialDataDto>>(`${this.apiUrl}/initial-data`, { params });
  }

  // ==========================================
  // 🏷️ ENDPOINTS DE CATEGORÍAS DE NEGOCIOS
  // ==========================================

  /**
   * Lista las categorías de negocios disponibles
   */
  getCategories(): Observable<Result<BusinessCategoryLookupDto[]>> {
    return this.http.get<Result<BusinessCategoryLookupDto[]>>(`${this.apiUrl}/categories`);
  }

  /**
   * Registra una nueva categoría de negocio desde el panel administrativo
   */
  registerCategory(category: RegisterBusinessCategoryRequestDto): Observable<Result<boolean>> {
    return this.http.post<Result<boolean>>(`${this.apiUrl}/categories/register`, category);
  }

  /**
   * Actualiza el nombre de una categoría de negocio existente
   */
  updateCategory(category: UpdateBusinessCategoryRequestDto): Observable<Result<boolean>> {
    return this.http.put<Result<boolean>>(`${this.apiUrl}/categories/update`, category);
  }

  // ==========================================
  // 🏪 ENDPOINTS DE GESTIÓN (CRUD PATROCINADORES)
  // ==========================================

  /**
   * Obtiene la lista de comercios patrocinados paginada y con filtros dinámicos
   */
  getPagedBusinesses(filters: BusinessFilterRequestDto): Observable<Result<PagedResultDto<BusinessDetailsDto>>> {
    let params = new HttpParams()
      .set('pageNumber', filters.pageNumber.toString())
      .set('pageSize', filters.pageSize.toString());

    if (filters.searchTerm && filters.searchTerm.trim() !== '') {
      params = params.set('searchTerm', filters.searchTerm.trim());
    }

    if (filters.idBusinessCategory && filters.idBusinessCategory > 0) {
      params = params.set('idBusinessCategory', filters.idBusinessCategory.toString());
    }

    if (filters.state !== null && filters.state !== undefined) {
      params = params.set('state', filters.state.toString());
    }

    return this.http.get<Result<PagedResultDto<BusinessDetailsDto>>>(`${this.apiUrl}/list`, { params });
  }

  /**
   * Registra un nuevo comercio patrocinado y sus atractivos vinculados
   */
  registerBusiness(business: RegisterBusinessRequestDto): Observable<Result<boolean>> {
    return this.http.post<Result<boolean>>(`${this.apiUrl}/register`, business);
  }

  /**
   * Actualiza los datos de un comercio patrocinado y refresca sus lugares vinculados
   */
  updateBusiness(business: UpdateBusinessRequestDto): Observable<Result<boolean>> {
    return this.http.put<Result<boolean>>(`${this.apiUrl}/update`, business);
  }

  /**
   * Activa o suspende rápidamente el estado de un anuncio
   */
  toggleBusinessState(id: number): Observable<Result<boolean>> {
    return this.http.patch<Result<boolean>>(`${this.apiUrl}/toggle-state/${id}`, {});
  }

  /**
   * Elimina un comercio patrocinado y sus relaciones
   */
  deleteBusiness(id: number): Observable<Result<boolean>> {
    return this.http.delete<Result<boolean>>(`${this.apiUrl}/delete/${id}`);
  }

  /**
   * Obtiene las métricas y estadísticas de publicidad
   */
  getAnalytics(): Observable<Result<PublicityAnalyticsDto>> {
    return this.http.get<Result<PublicityAnalyticsDto>>(`${this.apiUrl}/analytics`);
  }

  // ==========================================
  // 🌐 ENDPOINTS DE VISTA PÚBLICA
  // ==========================================

  /**
   * Obtiene los patrocinadores activos de alcance global
   */
  getGlobalSponsors(): Observable<Result<BusinessDetailsDto[]>> {
    return this.http.get<Result<BusinessDetailsDto[]>>(`${this.apiUrl}/global-sponsors`);
  }

  /**
   * Obtiene los negocios activos vinculados a un atractivo turístico específico
   */
  getActiveBusinessesByPlace(idPlace: number): Observable<Result<BusinessDetailsDto[]>> {
    return this.http.get<Result<BusinessDetailsDto[]>>(`${this.apiUrl}/by-place/${idPlace}`);
  }
}