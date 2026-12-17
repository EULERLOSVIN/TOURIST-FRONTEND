import {
  Component,
  AfterViewInit,
  ElementRef,
  ViewChild,
  HostListener,
  OnDestroy,
  OnInit,
  ChangeDetectorRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import * as echarts from 'echarts';
import { PlaceService } from '../../services/place.service';
import { CategoryLookupDto, PlaceDetailsDto } from '../../models/place.model';
import { ItineraryService } from '../../../home/services/itinerary.service';
import { ItineraryDetailsDto } from '../../../home/models/itinerary.model';

interface PlaceItineraryAnalytics {
  id: number;
  name: string;
  category: string;
  ubication: string;
  businessHours: string;
  imageUrl: string;
  addedIn2025: number;
  addedIn2026: number;
  ticketPrice: number;
}

type InclusionFilterMode = 'all' | 'included';

@Component({
  selector: 'app-admin-itinerary-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './itinerary.page.html',
  styleUrls: ['./itinerary.page.scss']
})
export class ItineraryPage implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('horizontalBarChart') horizontalBarChartRef?: ElementRef<HTMLDivElement>;
  @ViewChild('categoryPieChart') categoryPieChartRef?: ElementRef<HTMLDivElement>;
  @ViewChild('priceBarChart') priceBarChartRef?: ElementRef<HTMLDivElement>;

  private barChartInstance?: echarts.ECharts;
  private pieChartInstance?: echarts.ECharts;
  private priceChartInstance?: echarts.ECharts;

  searchTerm: string = '';
  selectedCategory: string = 'ALL';
  inclusionFilter: InclusionFilterMode = 'all';

  isLoading: boolean = true;
  errorMessage: string = '';
  placesData: PlaceItineraryAnalytics[] = [];
  placeCategories: CategoryLookupDto[] = [];

  constructor(
    private readonly placeService: PlaceService,
    private readonly itineraryService: ItineraryService,
    private readonly cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.cargarDatosReales();
  }

  ngAfterViewInit(): void {
    this.initCharts();
    this.updateAllCharts();
  }

  ngOnDestroy(): void {
    this.barChartInstance?.dispose();
    this.pieChartInstance?.dispose();
    this.priceChartInstance?.dispose();
  }

  @HostListener('window:resize')
  onResize(): void {
    this.barChartInstance?.resize();
    this.pieChartInstance?.resize();
    this.priceChartInstance?.resize();
  }

  private extractData<T>(res: unknown): T | undefined {
    const r = res as { data?: T; value?: T };
    return r?.data !== undefined ? r.data : r?.value;
  }

  private resolverNombreCategoriaPlace(
    p: Record<string, unknown>,
    categoryMap: Map<number, string>
  ): string {
    const catObj = (p['category'] ?? p['placeCategory']) as Record<string, unknown> | undefined;
    const directName = String(
      p['categoryName'] ??
      p['placeCategoryName'] ??
      p['categoryTitle'] ??
      p['nameCategory'] ??
      catObj?.['name'] ??
      catObj?.['title'] ??
      ''
    ).trim();

    if (directName) {
      return directName;
    }

    const catId = Number(
      p['idCategoryOfPlace'] ??
      p['idCategory'] ??
      p['idPlaceCategory'] ??
      p['categoryId'] ??
      catObj?.['idCategoryOfPlace'] ??
      catObj?.['idCategory'] ??
      catObj?.['id'] ??
      0
    );

    if (catId > 0 && categoryMap.has(catId)) {
      return categoryMap.get(catId)!;
    }

    return 'Atractivo Turístico';
  }

  private resolverImagenPlace(p: Record<string, unknown>): string {
    const gallery = p['galleryUrls'] ?? p['images'] ?? p['photos'];
    if (Array.isArray(gallery) && gallery.length > 0) {
      const first = String(gallery[0] ?? '').trim();
      if (first) return first;
    }
    const directImg = String(p['imageUrl'] ?? p['coverImageUrl'] ?? '').trim();
    return directImg || 'img/selva3.png';
  }

  cargarDatosReales(): void {
    this.isLoading = true;
    this.errorMessage = '';

    const accountIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const itineraryRequests: Record<string, ReturnType<ItineraryService['getItineraryByAccount']>> = {};
    for (const accId of accountIds) {
      itineraryRequests[`acc_${accId}`] = this.itineraryService
        .getItineraryByAccount(accId)
        .pipe(
          catchError(() =>
            of({ isSuccess: false, value: null } as unknown as ReturnType<ItineraryService['getItineraryByAccount']> extends infer O
              ? O extends import('rxjs').Observable<infer T>
                ? T
                : never
              : never)
          )
        );
    }

    forkJoin({
      placesRes: this.placeService
        .getPagedPlaces({ pageNumber: 1, pageSize: 100 })
        .pipe(catchError(() => of(null))),
      catsRes: this.placeService
        .getPlacesCategories()
        .pipe(catchError(() => of(null))),
      ...itineraryRequests
    }).subscribe({
      next: (results) => {
        const resMap = results as Record<string, unknown>;
        const placesRes = resMap['placesRes'];
        const catsRes = resMap['catsRes'];

        const catsData = this.extractData<CategoryLookupDto[]>(catsRes);
        this.placeCategories = Array.isArray(catsData) ? catsData : [];

        const categoryMap = new Map<number, string>();
        for (const cat of this.placeCategories) {
          const cAny = cat as unknown as Record<string, unknown>;
          const idCat = Number(cAny['idCategoryOfPlace'] ?? cAny['idCategory'] ?? cAny['id'] ?? 0);
          const nameCat = String(cAny['name'] ?? cAny['categoryName'] ?? '').trim();
          if (idCat > 0 && nameCat) {
            categoryMap.set(idCat, nameCat);
          }
        }

        const counts2026ByPlace = new Map<number, number>();
        const counts2025ByPlace = new Map<number, number>();

        for (const accId of accountIds) {
          const itiRes = resMap[`acc_${accId}`] as {
            isSuccess?: boolean;
            data?: ItineraryDetailsDto;
            value?: ItineraryDetailsDto;
          } | null;
          const iti = this.extractData<ItineraryDetailsDto>(itiRes);
          if (!itiRes?.isSuccess || !iti?.days) continue;

          const yearStr = (iti.startDate || iti.creationDate || iti.days[0]?.date || '').substring(0, 4);
          const is2025 = yearStr === '2025';

          for (const day of iti.days) {
            for (const item of day.items || []) {
              const idPlace = Number(item.idPlace || 0);
              if (idPlace <= 0) continue;

              if (is2025) {
                counts2025ByPlace.set(idPlace, (counts2025ByPlace.get(idPlace) ?? 0) + 1);
              } else {
                counts2026ByPlace.set(idPlace, (counts2026ByPlace.get(idPlace) ?? 0) + 1);
              }
            }
          }
        }

        const paged = this.extractData<{ items?: PlaceDetailsDto[] }>(placesRes);
        if (placesRes && Array.isArray(paged?.items)) {
          this.placesData = paged.items
            .map((rawPlace) => {
              const p = rawPlace as unknown as Record<string, unknown>;
              const id = Number(p['idPlace'] ?? p['id'] ?? 0);
              const c2026 = counts2026ByPlace.get(id) ?? 0;
              const c2025 = counts2025ByPlace.get(id) ?? 0;

              return {
                id,
                name: String(p['title'] ?? p['name'] ?? '').trim(),
                category: this.resolverNombreCategoriaPlace(p, categoryMap),
                ubication: String(p['ubication'] ?? p['location'] ?? 'Tingo María').trim() || 'Tingo María',
                businessHours: String(p['businessHours'] ?? p['schedule'] ?? '').trim(),
                imageUrl: this.resolverImagenPlace(p),
                addedIn2025: c2025,
                addedIn2026: c2026,
                ticketPrice: Number(p['costAdult'] ?? p['ticketPrice'] ?? 0) || 0
              };
            })
            .filter((p) => p.id > 0 && p.name !== '')
            .sort((a, b) => b.addedIn2026 - a.addedIn2026);
        } else {
          this.placesData = [];
          this.errorMessage = 'No se pudieron cargar los atractivos desde el servidor.';
        }

        this.isLoading = false;
        this.cdr.detectChanges();
        this.updateAllCharts();
      },
      error: () => {
        this.isLoading = false;
        this.errorMessage = 'Error de conexión al consultar los datos reales de itinerarios.';
        this.cdr.detectChanges();
      }
    });
  }

  get has2025Data(): boolean {
    return this.placesData.some((p) => p.addedIn2025 > 0);
  }

  get categories(): string[] {
    const set = new Set<string>();
    for (const cat of this.placeCategories) {
      const cAny = cat as unknown as Record<string, unknown>;
      const nameCat = String(cAny['name'] ?? cAny['categoryName'] ?? '').trim();
      if (nameCat) set.add(nameCat);
    }
    for (const p of this.placesData) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }

  get filteredPlaces(): PlaceItineraryAnalytics[] {
    const term = this.searchTerm.trim().toLowerCase();

    return this.placesData.filter((p) => {
      const matchesCategory = this.selectedCategory === 'ALL' || p.category === this.selectedCategory;
      const matchesInclusion = this.inclusionFilter === 'all' || p.addedIn2026 > 0;
      const matchesTerm =
        !term ||
        p.name.toLowerCase().includes(term) ||
        p.category.toLowerCase().includes(term) ||
        p.ubication.toLowerCase().includes(term) ||
        `#${p.id}`.includes(term);

      return matchesCategory && matchesInclusion && matchesTerm;
    });
  }

  onFilterChange(): void {
    this.updateAllCharts();
  }

  resetFilters(): void {
    this.searchTerm = '';
    this.selectedCategory = 'ALL';
    this.inclusionFilter = 'all';
    this.updateAllCharts();
  }

  get totalInclusions2026(): number {
    return this.filteredPlaces.reduce((acc, p) => acc + p.addedIn2026, 0);
  }

  get activeDestinationsCount(): number {
    return this.filteredPlaces.filter((p) => p.addedIn2026 > 0).length;
  }

  get averageTicketPrice(): number {
    if (this.filteredPlaces.length === 0) return 0;
    const sum = this.filteredPlaces.reduce((acc, p) => acc + p.ticketPrice, 0);
    return sum / this.filteredPlaces.length;
  }

  get topDestinationName(): string {
    if (this.filteredPlaces.length === 0) return '—';
    const top = [...this.filteredPlaces].sort((a, b) => b.addedIn2026 - a.addedIn2026)[0];
    return top && top.addedIn2026 > 0 ? `${top.name} (${top.addedIn2026})` : 'Sin inclusiones aún';
  }

  private initCharts(): void {
    if (this.horizontalBarChartRef?.nativeElement && !this.barChartInstance) {
      this.barChartInstance = echarts.init(this.horizontalBarChartRef.nativeElement);
    }
    if (this.categoryPieChartRef?.nativeElement && !this.pieChartInstance) {
      this.pieChartInstance = echarts.init(this.categoryPieChartRef.nativeElement);
    }
    if (this.priceBarChartRef?.nativeElement && !this.priceChartInstance) {
      this.priceChartInstance = echarts.init(this.priceBarChartRef.nativeElement);
    }
  }

  private updateAllCharts(): void {
    this.initCharts();
    this.updateHorizontalBarChart();
    this.updateCategoryPieChart();
    this.updatePriceBarChart();
  }

  private updateHorizontalBarChart(): void {
    if (!this.barChartInstance) return;

    const topPlaces = [...this.filteredPlaces]
      .sort((a, b) => b.addedIn2026 - a.addedIn2026)
      .slice(0, 7);

    const categoriesY = topPlaces.map((p) => p.name).reverse();
    const series2026 = topPlaces.map((p) => p.addedIn2026).reverse();
    const series2025 = topPlaces.map((p) => p.addedIn2025).reverse();

    const series: echarts.SeriesOption[] = [
      {
        name: 'Inclusiones 2026',
        type: 'bar',
        barMaxWidth: 22,
        showBackground: true,
        backgroundStyle: {
          color: 'rgba(27, 107, 58, 0.06)',
          borderRadius: [0, 6, 6, 0]
        },
        data: series2026,
        itemStyle: {
          color: '#1b6b3a',
          borderRadius: [0, 6, 6, 0]
        },
        label: {
          show: true,
          position: 'right',
          color: '#14452f',
          fontWeight: 700,
          fontSize: 12
        }
      }
    ];

    if (this.has2025Data) {
      series.unshift({
        name: 'Inclusiones 2025',
        type: 'bar',
        barMaxWidth: 22,
        data: series2025,
        itemStyle: {
          color: '#00b4d8',
          borderRadius: [0, 6, 6, 0]
        }
      });
    }

    const option: echarts.EChartsOption = {
      animationDuration: 300,
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' }
      },
      legend: {
        top: '0%',
        right: '2%',
        textStyle: { color: '#334155', fontWeight: 600, fontSize: 12 }
      },
      grid: {
        left: '2%',
        right: '6%',
        bottom: '4%',
        top: '15%',
        containLabel: true
      },
      xAxis: {
        type: 'value',
        minInterval: 1,
        axisLabel: { color: '#64748b', fontSize: 11 },
        splitLine: { lineStyle: { type: 'dashed', color: '#e2e8f0' } }
      },
      yAxis: {
        type: 'category',
        data: categoriesY,
        axisLine: { lineStyle: { color: '#cbd5e1' } },
        axisLabel: { color: '#1e293b', fontWeight: 600, fontSize: 11 }
      },
      series
    };

    this.barChartInstance.setOption(option, { notMerge: true });
    this.barChartInstance.resize();
  }

  private updateCategoryPieChart(): void {
    if (!this.pieChartInstance) return;

    const mapCat = new Map<string, number>();
    for (const p of this.filteredPlaces) {
      const cat = p.category || 'Atractivo Turístico';
      // Suma inclusiones si hay; si no hay inclusiones aún, cuenta atractivos por categoría para que el pastel siempre sea útil
      const weight = p.addedIn2026 > 0 ? p.addedIn2026 : 1;
      mapCat.set(cat, (mapCat.get(cat) ?? 0) + weight);
    }

    const hasAnyInclusion = this.filteredPlaces.some((p) => p.addedIn2026 > 0);
    const pieData = Array.from(mapCat.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    const option: echarts.EChartsOption = {
      animationDuration: 300,
      tooltip: {
        trigger: 'item',
        formatter: hasAnyInclusion
          ? '<b>{b}</b><br/>Inclusiones: {c} ({d}%)'
          : '<b>{b}</b><br/>Atractivos: {c} ({d}%)'
      },
      legend: {
        bottom: '0%',
        left: 'center',
        itemWidth: 11,
        itemHeight: 11,
        textStyle: { color: '#334155', fontSize: 11, fontWeight: 500 }
      },
      color: ['#1b6b3a', '#00b4d8', '#ffb703', '#f72585', '#06d6a0', '#6366f1', '#64748b'],
      series: [
        {
          name: hasAnyInclusion ? 'Inclusiones' : 'Atractivos',
          type: 'pie',
          center: ['50%', '43%'],
          radius: ['42%', '68%'],
          itemStyle: {
            borderRadius: 6,
            borderColor: '#fff',
            borderWidth: 2
          },
          label: { show: false },
          emphasis: {
            scale: true,
            scaleSize: 5
          },
          data: pieData
        }
      ]
    };

    this.pieChartInstance.setOption(option, { notMerge: true });
    this.pieChartInstance.resize();
  }

  private updatePriceBarChart(): void {
    if (!this.priceChartInstance) return;

    const topPriced = [...this.filteredPlaces]
      .sort((a, b) => b.ticketPrice - a.ticketPrice)
      .slice(0, 8);

    const option: echarts.EChartsOption = {
      animationDuration: 300,
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [params];
          const first = list[0] as { name?: string; value?: number } | undefined;
          return `<b>${first?.name ?? ''}</b><br/>Entrada adulto: <b>S/. ${Number(first?.value ?? 0).toFixed(2)}</b>`;
        }
      },
      grid: {
        left: '3%',
        right: '3%',
        bottom: '6%',
        top: '12%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        data: topPriced.map((p) => p.name),
        axisLine: { lineStyle: { color: '#cbd5e1' } },
        axisLabel: {
          color: '#334155',
          fontSize: 11,
          interval: 0,
          rotate: topPriced.length > 4 ? 18 : 0
        }
      },
      yAxis: {
        type: 'value',
        axisLabel: {
          color: '#64748b',
          fontSize: 11,
          formatter: 'S/. {value}'
        },
        splitLine: { lineStyle: { type: 'dashed', color: '#e2e8f0' } }
      },
      series: [
        {
          name: 'Entrada (S/.)',
          type: 'bar',
          barMaxWidth: 28,
          data: topPriced.map((p) => p.ticketPrice),
          itemStyle: {
            color: '#2d6a4f',
            borderRadius: [6, 6, 0, 0]
          },
          label: {
            show: true,
            position: 'top',
            color: '#14452f',
            fontWeight: 600,
            fontSize: 11,
            formatter: 'S/. {c}'
          }
        }
      ]
    };

    this.priceChartInstance.setOption(option, { notMerge: true });
    this.priceChartInstance.resize();
  }

  getMaxAdded(): number {
    if (this.filteredPlaces.length === 0) return 1;
    return Math.max(...this.filteredPlaces.map((p) => p.addedIn2026), 1);
  }

  getPercentage(value: number): number {
    return Math.round((value / this.getMaxAdded()) * 100);
  }
}