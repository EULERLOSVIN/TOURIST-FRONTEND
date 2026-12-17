import {
  Component,
  OnInit,
  AfterViewInit,
  OnDestroy,
  ElementRef,
  ViewChild,
  HostListener,
  ChangeDetectorRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import * as echarts from 'echarts';
import { DashboardService } from '../../services/dashboard.service';
import { CommentModerationDto } from '../../models/review.model';
import { PlaceReviewChartDto } from '../../models/dashboard.model';

type TipoReporteDashboard = 'resumen' | 'resenas_pendientes' | 'ranking_lugares';

@Component({
  selector: 'app-dashboard.page',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
})
export class DashboardPage implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('reviewsBarChart') reviewsBarChartRef?: ElementRef<HTMLDivElement>;
  @ViewChild('moderationDonutChart') moderationDonutChartRef?: ElementRef<HTMLDivElement>;
  @ViewChild('ratingChart') ratingChartRef?: ElementRef<HTMLDivElement>;

  private barChartInstance?: echarts.ECharts;
  private donutChartInstance?: echarts.ECharts;
  private ratingChartInstance?: echarts.ECharts;

  cargando: boolean = true;
  fechaActualLabel: string = '';

  // KPIs
  totalLugares: number = 0;
  totalTrabajadores: number = 0;
  totalResenasAprobadas: number = 0;
  totalResenasPendientes: number = 0;

  // Datos base
  resenasPendientes: CommentModerationDto[] = [];
  chartData: PlaceReviewChartDto[] = [];

  // Filtros interactivos
  searchReviewTerm: string = '';
  selectedPlaceFilter: string = 'ALL';
  minRatingFilter: number = 0;

  // Reportes
  tipoReporteSeleccionado: TipoReporteDashboard = 'resumen';

  constructor(
    private readonly dashboardService: DashboardService,
    private readonly cdr: ChangeDetectorRef
  ) {
    this.fechaActualLabel = this.formatearFechaActual();
  }

  ngOnInit(): void {
    this.cargarMetrics();
  }

  ngAfterViewInit(): void {
    this.initCharts();
    this.updateAllCharts();
  }

  ngOnDestroy(): void {
    this.barChartInstance?.dispose();
    this.donutChartInstance?.dispose();
    this.ratingChartInstance?.dispose();
  }

  @HostListener('window:resize')
  onResize(): void {
    this.barChartInstance?.resize();
    this.donutChartInstance?.resize();
    this.ratingChartInstance?.resize();
  }

  private formatearFechaActual(): string {
    const hoy = new Date();
    const texto = hoy.toLocaleDateString('es-PE', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    });
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  cargarMetrics(): void {
    this.cargando = true;

    this.dashboardService.getDashboardMetrics().subscribe({
      next: (res) => {
        if (res.isSuccess && res.value) {
          const data = res.value;

          this.totalLugares = data.totalPlaces ?? 0;
          this.totalTrabajadores = data.totalWorkers ?? 0;
          this.totalResenasAprobadas = data.totalApprovedReviews ?? 0;
          this.totalResenasPendientes = data.totalPendingReviews ?? 0;

          this.resenasPendientes = Array.isArray(data.pendingReviews) ? data.pendingReviews : [];
          this.chartData = Array.isArray(data.chartData) ? data.chartData : [];
        }

        this.cargando = false;
        this.cdr.detectChanges();
        this.updateAllCharts();
      },
      error: (err) => {
        console.error('Error al cargar las métricas del dashboard:', err);
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  get lugaresDisponibles(): string[] {
    const set = new Set<string>();
    for (const c of this.chartData) {
      if (c.placeName) set.add(c.placeName);
    }
    for (const r of this.resenasPendientes) {
      if (r.placeName) set.add(r.placeName);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }

  get filteredReviews(): CommentModerationDto[] {
    const term = this.searchReviewTerm.trim().toLowerCase();
    const minRating = Number(this.minRatingFilter || 0);

    return this.resenasPendientes.filter((r) => {
      const matchesPlace =
        this.selectedPlaceFilter === 'ALL' || r.placeName === this.selectedPlaceFilter;
      const ratingNum = Number(r.qualification ?? 0);
      const matchesRating = minRating <= 0 || ratingNum >= minRating;
      const matchesTerm =
        !term ||
        (r.nameUser || '').toLowerCase().includes(term) ||
        (r.placeName || '').toLowerCase().includes(term) ||
        (r.commentText || '').toLowerCase().includes(term);

      return matchesPlace && matchesRating && matchesTerm;
    });
  }

  get filteredChartData(): PlaceReviewChartDto[] {
    if (this.selectedPlaceFilter === 'ALL') {
      return this.chartData;
    }
    return this.chartData.filter((item) => item.placeName === this.selectedPlaceFilter);
  }

  get hayFiltrosActivos(): boolean {
    return (
      this.searchReviewTerm.trim() !== '' ||
      this.selectedPlaceFilter !== 'ALL' ||
      Number(this.minRatingFilter || 0) > 0
    );
  }

  onFilterChange(): void {
    this.minRatingFilter = Number(this.minRatingFilter || 0);
    this.cdr.detectChanges();
    this.updateAllCharts();
  }

  limpiarFiltros(): void {
    this.searchReviewTerm = '';
    this.selectedPlaceFilter = 'ALL';
    this.minRatingFilter = 0;
    this.cdr.detectChanges();
    this.updateAllCharts();
  }

  private initCharts(): void {
    if (this.reviewsBarChartRef?.nativeElement && !this.barChartInstance) {
      this.barChartInstance = echarts.init(this.reviewsBarChartRef.nativeElement);
    }
    if (this.moderationDonutChartRef?.nativeElement && !this.donutChartInstance) {
      this.donutChartInstance = echarts.init(this.moderationDonutChartRef.nativeElement);
    }
    if (this.ratingChartRef?.nativeElement && !this.ratingChartInstance) {
      this.ratingChartInstance = echarts.init(this.ratingChartRef.nativeElement);
    }
  }

  private updateAllCharts(): void {
    this.initCharts();
    this.updateReviewsBarChart();
    this.updateModerationDonutChart();
    this.updateRatingChart();
  }

  private updateReviewsBarChart(): void {
    if (!this.barChartInstance) return;

    const items = [...this.filteredChartData]
      .sort((a, b) => b.reviewCount - a.reviewCount)
      .slice(0, 8);

    const total = items.reduce((acc, item) => acc + Number(item.reviewCount || 0), 0);

    const option: echarts.EChartsOption = {
      animationDuration: 450,
      animationEasing: 'cubicOut',
      tooltip: {
        trigger: 'axis',
        axisPointer: {
          type: 'shadow'
        },
        backgroundColor: '#0c2920',
        borderColor: '#22937e',
        borderWidth: 1,
        padding: [10, 14],
        textStyle: { color: '#f8fafc', fontSize: 12 },
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [params];
          const first = list[0] as { name?: string; value?: number } | undefined;
          const count = Number(first?.value ?? 0);
          const pct = total > 0 ? ((count / total) * 100).toFixed(1) : '0.0';
          return `
            <div>
              <div style="font-weight:700;font-size:13px;color:#6ee7b7;margin-bottom:4px;">${first?.name ?? ''}</div>
              <div style="display:flex;justify-content:space-between;gap:14px;">
                <span style="color:#cbd5e1;">Reseñas:</span>
                <strong style="color:#ffffff;">${count} (${pct}%)</strong>
              </div>
            </div>
          `;
        }
      },
      grid: {
        left: '2%',
        right: '3%',
        bottom: '6%',
        top: '12%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        data: items.map((i) => i.placeName),
        axisLine: { lineStyle: { color: '#dce6e2' } },
        axisTick: { show: false },
        axisLabel: {
          color: '#1e293b',
          fontWeight: 600,
          fontSize: 11,
          interval: 0,
          rotate: items.length > 4 ? 14 : 0
        }
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: '#64748b', fontSize: 11, fontWeight: 500 },
        splitLine: {
          lineStyle: { type: 'dashed', color: '#e6eeeb' }
        }
      },
      series: [
        {
          name: 'Reseñas',
          type: 'bar',
          barWidth: 28,
          data: items.map((i) => i.reviewCount),
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#0f5132' },
              { offset: 0.55, color: '#22937e' },
              { offset: 1, color: '#34d399' }
            ]),
            borderRadius: [10, 10, 4, 4],
            shadowColor: 'rgba(27, 107, 58, 0.22)',
            shadowBlur: 12,
            shadowOffsetY: 5
          },
          emphasis: {
            itemStyle: {
              color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: '#0a3b24' },
                { offset: 1, color: '#10b981' }
              ]),
              shadowBlur: 18,
              shadowColor: 'rgba(27, 107, 58, 0.35)'
            }
          },
          label: {
            show: true,
            position: 'top',
            distance: 6,
            color: '#0f3d32',
            fontWeight: 700,
            fontSize: 12
          }
        }
      ]
    };

    this.barChartInstance.setOption(option, { notMerge: true });
    this.barChartInstance.resize();
  }

  private updateModerationDonutChart(): void {
    if (!this.donutChartInstance) return;

    const total = this.totalResenasAprobadas + this.totalResenasPendientes;

    const option: echarts.EChartsOption = {
      animationDuration: 400,
      tooltip: {
        trigger: 'item',
        backgroundColor: '#0c2920',
        borderColor: '#22937e',
        borderWidth: 1,
        textStyle: { color: '#f8fafc', fontSize: 12 },
        formatter: '<b>{b}</b><br/>Cantidad: <b>{c}</b> ({d}%)'
      },
      title: {
        text: String(total),
        subtext: 'Total reseñas',
        left: 'center',
        top: '34%',
        textStyle: {
          fontSize: 22,
          fontWeight: 800,
          color: '#0f3d32'
        },
        subtextStyle: {
          fontSize: 11,
          color: '#64748b',
          fontWeight: 600
        },
        itemGap: 2
      },
      legend: {
        bottom: '0%',
        left: 'center',
        itemWidth: 11,
        itemHeight: 11,
        icon: 'circle',
        textStyle: { color: '#334155', fontSize: 12, fontWeight: 600 }
      },
      color: ['#22937e', '#f59e0b'],
      series: [
        {
          name: 'Estado de Reseñas',
          type: 'pie',
          center: ['50%', '43%'],
          radius: ['52%', '74%'],
          avoidLabelOverlap: true,
          itemStyle: {
            borderRadius: 8,
            borderColor: '#ffffff',
            borderWidth: 3
          },
          emphasis: {
            scale: true,
            scaleSize: 6
          },
          label: { show: false },
          data: [
            { name: 'Aprobadas', value: this.totalResenasAprobadas },
            { name: 'Por Moderar', value: this.totalResenasPendientes }
          ]
        }
      ]
    };

    this.donutChartInstance.setOption(option, { notMerge: true });
    this.donutChartInstance.resize();
  }

  private updateRatingChart(): void {
    if (!this.ratingChartInstance) return;

    const minRating = Number(this.minRatingFilter || 0);
    const counts = [0, 0, 0, 0, 0];

    for (const r of this.filteredReviews) {
      const star = Math.min(5, Math.max(1, Math.round(Number(r.qualification || 0))));
      counts[star - 1] += 1;
    }

    const option: echarts.EChartsOption = {
      animationDuration: 400,
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: '#0c2920',
        borderColor: '#f59e0b',
        borderWidth: 1,
        textStyle: { color: '#f8fafc', fontSize: 12 }
      },
      legend: {
        top: '0%',
        right: '2%',
        itemWidth: 12,
        itemHeight: 10,
        textStyle: { color: '#334155', fontSize: 11, fontWeight: 600 }
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '4%',
        top: '18%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        data: ['1 ★', '2 ★', '3 ★', '4 ★', '5 ★'],
        axisLine: { lineStyle: { color: '#dce6e2' } },
        axisTick: { show: false },
        axisLabel: { color: '#0f3d32', fontWeight: 700, fontSize: 12 }
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: '#64748b', fontSize: 11 },
        splitLine: { lineStyle: { type: 'dashed', color: '#e6eeeb' } }
      },
      series: [
        {
          name: minRating > 0 ? `Reseñas (${minRating}+ ★)` : 'Cantidad',
          type: 'bar',
          barWidth: 26,
          data: counts,
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#fbbf24' },
              { offset: 1, color: '#d97706' }
            ]),
            borderRadius: [8, 8, 2, 2]
          },
          label: {
            show: true,
            position: 'top',
            color: '#78350f',
            fontWeight: 700,
            fontSize: 11
          }
        },
        {
          name: 'Tendencia',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 8,
          data: counts,
          lineStyle: {
            color: '#1b6b3a',
            width: 2.5
          },
          itemStyle: {
            color: '#1b6b3a',
            borderColor: '#ffffff',
            borderWidth: 2
          }
        }
      ]
    };

    this.ratingChartInstance.setOption(option, { notMerge: true });
    this.ratingChartInstance.resize();
  }

  exportarReporteCSV(): void {
    let csvContent = '';
    let filename = 'tingogo-reporte.csv';

    if (this.tipoReporteSeleccionado === 'ranking_lugares') {
      filename = 'tingogo-ranking-lugares.csv';
      csvContent =
        'Lugar,Total Reseñas\n' +
        this.filteredChartData
          .map((item) => `"${(item.placeName || '').replace(/"/g, '""')}",${item.reviewCount}`)
          .join('\n');
    } else if (this.tipoReporteSeleccionado === 'resenas_pendientes') {
      filename = 'tingogo-resenas-pendientes.csv';
      csvContent =
        'ID,Usuario,Lugar,Calificacion,Comentario\n' +
        this.filteredReviews
          .map(
            (r) =>
              `${r.idComment},"${(r.nameUser || '').replace(/"/g, '""')}","${(r.placeName || '').replace(/"/g, '""')}",${r.qualification},"${(r.commentText || '').replace(/"/g, '""')}"`
          )
          .join('\n');
    } else {
      filename = 'tingogo-resumen-ejecutivo.csv';
      csvContent = [
        'Metrica,Valor',
        `Fecha,${this.fechaActualLabel}`,
        `Lugares Totales,${this.totalLugares}`,
        `Trabajadores,${this.totalTrabajadores}`,
        `Resenas Aprobadas,${this.totalResenasAprobadas}`,
        `Resenas Pendientes,${this.totalResenasPendientes}`,
        `Resenas Pendientes Filtradas,${this.filteredReviews.length}`
      ].join('\n');
    }

    const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}