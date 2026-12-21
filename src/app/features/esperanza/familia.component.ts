import { Component, Input } from '@angular/core';
import { ControlContainer, FormsModule, NgForm } from '@angular/forms';
import { Persona } from '../../core/services/esperanza.service';

@Component({
  selector:'app-familia', imports:[FormsModule],
  viewProviders:[{provide:ControlContainer,useExisting:NgForm}],
  styleUrl:'./esperanza.css',styles:[':host {display:block;min-height:0;background:none}'],
  template:`
    <div class="grid">
      <label>Relación con el anfitrión *
        <select [name]="'vinculo'+clave" required [(ngModel)]="persona.vinculo" (ngModelChange)="persona.familia=null">
          @if(administrativo || persona.vinculo!=='INVITADO'){
            <option value="CONYUGE">Esposo/a</option><option value="HIJO">Hijo/a</option><option value="FAMILIAR">Otro familiar</option>
          }
          @if(administrativo || persona.vinculo==='INVITADO'){<option value="INVITADO">Invitado/a</option>}
        </select>
      </label>
      @if(persona.vinculo==='INVITADO'){
        <label>Familia invitada (opcional)
          <input [name]="'familia'+clave" maxlength="80" placeholder="Ej.: Familia Soto Díaz" [(ngModel)]="persona.familia">
          <span>Usa el mismo nombre para los integrantes de esa familia.</span>
        </label>
      }
    </div>
    <div class="grid">
      <label>Pastor de red de esta persona
        <select [name]="'red'+clave" [(ngModel)]="persona.pastor">
          <option [ngValue]="null">Sin red / no sabe</option>
          @for(red of redes;track red){<option [value]="red">{{red}}{{red===pastor?' · Tu red':''}}</option>}
        </select>
      </label>
      <label>Servidor o líder de GDC
        <select [name]="'modo'+clave" [ngModel]="persona.lider==null?'sin':otro || persona.lider!==lider?'otro':'mismo'" (ngModelChange)="elegir($event)">
          <option value="sin">Sin GDC / no sabe</option><option value="mismo">Mismo líder: {{lider}}</option><option value="otro">Otro líder</option>
        </select>
      </label>
    </div>
    @if(persona.lider!=null && (otro || persona.lider!==lider)){
      <label>Nombre del servidor o líder de GDC *<input [name]="'otro'+clave" required maxlength="150" pattern=".*\\S.*" [(ngModel)]="persona.lider"></label>
    }
  `
})
export class FamiliaComponent {
  @Input({required:true}) persona!:Persona;
  @Input({required:true}) redes!:string[];
  @Input({required:true}) pastor!:string;
  @Input({required:true}) lider!:string;
  @Input() clave=0;
  @Input() administrativo=false;
  otro=false;
  elegir(modo:string){
    this.otro=modo==='otro';
    this.persona.lider=this.otro?'':modo==='mismo'?this.lider:null;
  }
}
