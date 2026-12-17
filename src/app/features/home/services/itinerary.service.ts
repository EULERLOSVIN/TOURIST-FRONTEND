import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environment/environment';
import { Result } from '../../../shared/models/result.model';
import {
  ItineraryDetailsDto,
  ItineraryDayDto,
  ItineraryItemDto,
  UpdateItineraryHeaderRequestDto,
  AddItineraryDayRequestDto,
  UpdateDayLogisticsRequestDto,
  ApplyLodgingAllDaysRequestDto,
  AddItineraryItemRequestDto,
  UpdateItemScheduleRequestDto,
  ReorderItineraryItemsRequestDto
} from '../models/itinerary.model';

@Injectable({
  providedIn: 'root'
})
export class ItineraryService {
  private readonly apiUrl = `${environment.apiUrl}/Itinerary`;

  constructor(private readonly http: HttpClient) { }

  // ==========================================
  // 🧳 CABECERA Y CARGA DEL ITINERARIO
  // ==========================================

  getItineraryByAccount(idAccount: number, defaultTitle?: string): Observable<Result<ItineraryDetailsDto>> {
    let params = new HttpParams();
    if (defaultTitle && defaultTitle.trim() !== '') {
      params = params.set('defaultTitle', defaultTitle.trim());
    }

    return this.http.get<Result<ItineraryDetailsDto>>(`${this.apiUrl}/by-account/${idAccount}`, { params });
  }

  updateItineraryHeader(header: UpdateItineraryHeaderRequestDto): Observable<Result<boolean>> {
    return this.http.put<Result<boolean>>(`${this.apiUrl}/update-header`, header);
  }

  // ==========================================
  // 🗓️ GESTIÓN DE DÍAS Y LOGÍSTICA
  // ==========================================

  addDay(day: AddItineraryDayRequestDto): Observable<Result<ItineraryDayDto>> {
    return this.http.post<Result<ItineraryDayDto>>(`${this.apiUrl}/days/add`, day);
  }

  updateDayLogistics(logistics: UpdateDayLogisticsRequestDto): Observable<Result<boolean>> {
    return this.http.put<Result<boolean>>(`${this.apiUrl}/days/logistics`, logistics);
  }

  applyLodgingToAllDays(lodging: ApplyLodgingAllDaysRequestDto): Observable<Result<boolean>> {
    return this.http.put<Result<boolean>>(`${this.apiUrl}/days/apply-lodging-all`, lodging);
  }

  deleteDay(idItineraryDay: number, idAccount: number): Observable<Result<boolean>> {
    const params = new HttpParams().set('idAccount', idAccount.toString());
    return this.http.delete<Result<boolean>>(`${this.apiUrl}/days/${idItineraryDay}`, { params });
  }

  // ==========================================
  // 📍 GESTIÓN DE ATRACTIVOS EN EL DÍA
  // ==========================================

  addItem(item: AddItineraryItemRequestDto): Observable<Result<ItineraryItemDto>> {
    return this.http.post<Result<ItineraryItemDto>>(`${this.apiUrl}/items/add`, item);
  }

  updateItemSchedule(schedule: UpdateItemScheduleRequestDto): Observable<Result<boolean>> {
    return this.http.put<Result<boolean>>(`${this.apiUrl}/items/schedule`, schedule);
  }

  reorderItems(reorder: ReorderItineraryItemsRequestDto): Observable<Result<boolean>> {
    return this.http.put<Result<boolean>>(`${this.apiUrl}/items/reorder`, reorder);
  }

  deleteItem(idItineraryItem: number, idAccount: number): Observable<Result<boolean>> {
    const params = new HttpParams().set('idAccount', idAccount.toString());
    return this.http.delete<Result<boolean>>(`${this.apiUrl}/items/${idItineraryItem}`, { params });
  }
}