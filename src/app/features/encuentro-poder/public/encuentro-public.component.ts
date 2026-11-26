import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { Comuna } from '../../../core/models/consolidado.model';
import { ComunaService } from '../../../core/services/comuna.service';
import { EncuentroPoderService } from '../../../core/services/encuentro-poder.service';
import { TelefonoChilenoValidator } from '../../../shared/validators/telefono-chileno.validator';
import { HttpErrorMapperService } from '../../../core/services/http-error-mapper.service';

@Component({
  selector: 'app-encuentro-public', standalone: true, imports: [CommonModule, ReactiveFormsModule],
  template: `<main class="public-page"><section class="card">
    <span class="eyebrow">Encuentro de Poder</span><h1>Inscripción@if (cicloNombre()) {<span>&nbsp;· {{ cicloNombre() }}</span>}</h1>
    @if (cargandoCiclo()) {<p class="cycle-state">Identificando ciclo...</p>}
    @if (inscripcionesAbiertas() !== false) {<p class="muted">Completa tus datos para participar en este ciclo.</p>
    <form [formGroup]="form" (ngSubmit)="enviar()">
      <label>Nombre y apellido *<input formControlName="nombreCompleto" autocomplete="name" maxlength="180"></label>
      <label>Teléfono *<input type="tel" inputmode="tel" formControlName="telefono" placeholder="56912345678" autocomplete="tel" maxlength="30">@if (form.controls.telefono.touched && form.controls.telefono.hasError('required')) {<small class="field-error">El teléfono es obligatorio.</small>} @else if (form.controls.telefono.touched && form.controls.telefono.hasError('telefonoChileno11Digitos')) {<small class="field-error">Ingresa 11 dígitos incluyendo 56. Ejemplo: 56912345678.</small>}</label>
      <label>Comuna<select formControlName="comuna"><option value="">{{ cargandoComunas() ? 'Cargando comunas...' : 'Selecciona una comuna' }}</option>@for (grupo of comunasPorProvincia(); track grupo.provincia) {<optgroup [label]="grupo.provincia">@for (comuna of grupo.comunas; track comuna.id) {<option [value]="comuna.nombre">{{ comuna.nombre }}</option>}</optgroup>}</select></label>
      <label>Invitado por / servidor de GDC<input formControlName="invitadoPor" maxlength="180"></label>
      <label>Tiempo en Catedral<input formControlName="tiempoCatedral" maxlength="100"></label>
      <button [disabled]="form.invalid || enviando() || (cargandoCiclo() && !cicloNombre())">{{ enviando() ? 'Enviando...' : 'Inscribirme' }}</button>
    </form>}
    @if (mensaje()) { <div class="success">{{ mensaje() }}</div> }
    @if (mensajeCierre()) { <div class="warning" role="status">{{ mensajeCierre() }}</div> }
    @if (errorCiclo()) { <div class="warning" role="status">{{ errorCiclo() }}</div> }
    @if (errorComunas()) { <div class="error">{{ errorComunas() }}</div> }
    @if (errorEnvio()) { <div class="error">{{ errorEnvio() }}</div> }
  </section></main>`,
  styles: [`:host{display:block;min-height:100vh;background:#101827;color:#f8fafc}.public-page{padding:32px 16px}.card{max-width:520px;margin:auto;background:#182337;border:1px solid #334155;border-radius:18px;padding:32px;box-shadow:0 18px 50px #0004}h1{font-size:34px;margin:8px 0;color:#f8fafc;overflow-wrap:anywhere}h1 span{color:#8fb7ff}.eyebrow{color:#8fb7ff;font-weight:700}.cycle-state,.muted{color:#aab7ca}.cycle-state{margin:8px 0}.muted{margin-top:10px}label{display:grid;gap:7px;margin:18px 0;color:#dbe5f2;font-weight:600}input,select{box-sizing:border-box;width:100%;min-width:0;padding:12px;border:1px solid #475569;border-radius:9px;background:#0f172a;color:#fff;font:inherit}select:disabled{opacity:.6}.field-error{color:#fca5a5;font-weight:500}button{width:100%;padding:13px;border:0;border-radius:9px;background:#4f8cff;color:#fff;font-weight:700;cursor:pointer}button:disabled{opacity:.55}.success,.warning,.error{margin-top:18px;padding:14px;border-radius:9px;overflow-wrap:anywhere}.success{background:#164e3b}.warning{background:#4a3515;color:#fde68a}.error{background:#642c35}@media(max-width:430px){.public-page{padding:18px 12px}.card{padding:22px 18px;border-radius:14px}h1{font-size:clamp(28px,9vw,34px)}input,select{font-size:16px}}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EncuentroPublicComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(EncuentroPoderService);
  private readonly comunaService = inject(ComunaService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly errorMapper = inject(HttpErrorMapperService);
  private readonly token = this.route.snapshot.paramMap.get('token') ?? '';
  readonly form = this.fb.nonNullable.group({ nombreCompleto: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(180)]], telefono: ['', [Validators.required, Validators.maxLength(30), TelefonoChilenoValidator.validarConCodigoPais()]], comuna: [{ value: '', disabled: true }], invitadoPor: ['', Validators.maxLength(180)], tiempoCatedral: ['', Validators.maxLength(100)] });
  readonly comunasPorProvincia = signal<{ provincia: string; comunas: Comuna[] }[]>([]);
  readonly cargandoComunas = signal(true);
  readonly cargandoCiclo = signal(true);
  readonly enviando = signal(false);
  readonly cicloNombre = signal(this.route.snapshot.queryParamMap.get('ciclo')?.trim() ?? '');
  readonly inscripcionesAbiertas = signal<boolean | null>(null);
  readonly mensajeCierre = signal('');
  readonly mensaje = signal('');
  readonly errorCiclo = signal('');
  readonly errorComunas = signal('');
  readonly errorEnvio = signal('');

  ngOnInit(): void {
    this.service.infoInscripcion(this.token).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.cargandoCiclo.set(false)),
    ).subscribe({
      next: info => {
        this.cicloNombre.set(info.cicloNombre);
        this.inscripcionesAbiertas.set(info.inscripcionesAbiertas);
        this.mensajeCierre.set(info.mensajeCierre ?? '');
      },
      error: () => {
        if (!this.cicloNombre()) {
          this.errorCiclo.set('No fue posible mostrar el nombre del ciclo, pero puedes continuar con la inscripción.');
        }
      },
    });
    this.comunaService.listarTodas().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.cargandoComunas.set(false)),
    ).subscribe({
      next: comunas => {
        const grupos = comunas.reduce((map, comuna) => {
          const lista = map.get(comuna.provincia) ?? [];
          lista.push(comuna);
          map.set(comuna.provincia, lista);
          return map;
        }, new Map<string, Comuna[]>());
        this.comunasPorProvincia.set([...grupos]
          .map(([provincia, lista]) => ({ provincia, comunas: lista }))
          .sort((a, b) => a.provincia.localeCompare(b.provincia, 'es')));
        this.form.controls.comuna.enable({ emitEvent: false });
      },
      error: () => this.errorComunas.set('No fue posible cargar las comunas.'),
    });
  }

  enviar(): void {
    if (this.form.invalid || this.enviando() || this.inscripcionesAbiertas() === false) { this.form.markAllAsTouched(); return; }
    this.enviando.set(true);
    this.mensaje.set('');
    this.errorEnvio.set('');
    this.service.inscribir(this.token, this.form.getRawValue()).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.enviando.set(false)),
    ).subscribe({
      next: resultado => {
        this.mensaje.set(`Inscripción registrada para ${resultado.persona.nombreCompleto}.`);
        this.form.reset();
      },
      error: error => this.errorEnvio.set(this.errorMapper.message(error, { fallback: 'No fue posible completar la inscripción.' })),
    });
  }
}
