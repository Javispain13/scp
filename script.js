(() => {
  const $ = (id) => document.getElementById(id);
  const cases = {
    "096": {
      title: "SCP-096 · EXPOSICIÓN VISUAL",
      incident: "El sujeto fue localizado tras un incidente de exposición a una anomalía visual. Presenta respuesta de estrés intensa y alteraciones fisiológicas ficticias.",
      observations: ["Agitación y respuesta limitada", "Oxigenación por debajo del objetivo del caso", "Actividad cardíaca elevada"],
      start: {hr:128, spo2:89, sys:92, dia:58, rr:26, temp:38.4},
      note: "El paciente reacciona a estímulos del entorno. Reducir estímulos puede ayudar en esta simulación."
    },
    "106": {
      title: "SCP-106 · CONTACTO ANÓMALO",
      incident: "El sujeto presenta deterioro sistémico ficticio tras un contacto anómalo. Se registran cambios progresivos no explicables por causas ordinarias.",
      observations: ["Perfusión periférica comprometida", "Temperatura elevada", "Respuesta irregular a estímulos"],
      start: {hr:118, spo2:91, sys:88, dia:54, rr:23, temp:39.1},
      note: "El caso incluye un factor anómalo persistente que no responde a todas las intervenciones."
    },
    "173": {
      title: "SCP-173 · TRAUMA DURANTE INCIDENTE",
      incident: "El sujeto sufrió lesiones durante una evacuación de emergencia. La simulación representa un cuadro de trauma y deterioro circulatorio.",
      observations: ["Presión arterial reducida", "Frecuencia cardíaca elevada", "Dolor y desorientación"],
      start: {hr:136, spo2:94, sys:84, dia:51, rr:29, temp:37.2},
      note: "El estado circulatorio es el principal indicador de evolución en este escenario."
    },
    "049": {
      title: "SCP-049 · CONTACTO CON ENTIDAD",
      incident: "El paciente fue recuperado tras contacto con una entidad anómala. Presenta un síndrome ficticio con alteraciones respiratorias y cardíacas.",
      observations: ["Respiración irregular", "Saturación descendente", "Temperatura corporal anómala"],
      start: {hr:110, spo2:86, sys:102, dia:66, rr:30, temp:35.8},
      note: "La evolución puede ser variable. Reevaluar el monitor después de cada intervención."
    }
  };

  let values, active = false, paused = false, seconds = 0, timer = null, difficulty = "standard";
  let anomaly = "096", interventionCount = 0, logEntries = 0, ended = false;
  const canvas = $("ecgCanvas"), ctx = canvas.getContext("2d");
  let phase = 0;

  function pad(n){return String(n).padStart(2,"0")}
  function timeString(s){return `${pad(Math.floor(s/60))}:${pad(s%60)}`}
  function log(message){
    const row = document.createElement("div");
    const time = document.createElement("time");
    time.textContent = timeString(seconds);
    const msg = document.createElement("span"); msg.textContent = message;
    row.append(time,msg); $("eventLog").prepend(row); logEntries++;
  }
  function setModal(title, message, buttons){
    $("modalTitle").textContent=title; $("modalText").textContent=message;
    const host=$("modalButtons"); host.innerHTML="";
    buttons.forEach(b=>{const el=document.createElement("button");el.textContent=b.label;if(b.primary)el.className="primary";el.onclick=()=>{ $("modal").classList.add("hidden"); b.action(); };host.append(el)});
    $("modal").classList.remove("hidden");
  }
  function stateName(){
    const score = (values.spo2-85)*1.2 + (values.sys-75)*.45 - Math.abs(values.hr-90)*.18 - Math.max(0,values.rr-20)*.4;
    if(score>22) return ["ESTABLE","good"];
    if(score>3) return ["VIGILANCIA","warning"];
    return ["CRÍTICO","bad"];
  }
  function render(){
    $("hr").innerHTML=`${Math.round(values.hr)} <small>BPM</small>`;
    $("spo2").innerHTML=`${Math.round(values.spo2)}<small>%</small>`;
    $("bp").innerHTML=`${Math.round(values.sys)}/${Math.round(values.dia)}<small> mmHg</small>`;
    $("rr").innerHTML=`${Math.round(values.rr)}<small> RPM</small>`;
    $("temp").innerHTML=`${values.temp.toFixed(1)}<small> °C</small>`;
    $("mapValue").textContent=Math.round((values.sys+2*values.dia)/3);
    $("spo2Bar").style.width=Math.max(0,Math.min(100,values.spo2))+"%";
    $("rrBar").style.width=Math.max(0,Math.min(100,values.rr*2.5))+"%";
    const [name,kind]=stateName();
    $("overallState").textContent=name; $("overallState").className=`state-text ${kind}`;
    $("monitorStatus").textContent=name;
    $("patientCondition").textContent = kind==="good"?"RESPUESTA PRESENTE · EN OBSERVACIÓN":kind==="warning"?"RESPUESTA LIMITADA · VIGILANCIA":"DETERIORO · ATENCIÓN PRIORITARIA";
    $("tempTrend").textContent=values.temp>38?"↑":values.temp<36?"↓":"→";
  }
  function drawECG(){
    const w=canvas.width,h=canvas.height;
    ctx.fillStyle="#07131b";ctx.fillRect(0,0,w,h);
    ctx.strokeStyle="#17313a";ctx.lineWidth=1;
    for(let x=0;x<w;x+=25){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}
    for(let y=0;y<h;y+=20){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}
    ctx.strokeStyle="#4ad89c";ctx.lineWidth=2;ctx.beginPath();
    for(let x=0;x<w;x++){
      const p=(x+phase)%130; let y=h/2+Math.sin((x+phase)*.045)*2;
      if(p>42&&p<48)y-= (p-42)*2;
      if(p>=48&&p<53)y-=12-(p-48)*2.4;
      if(p>=53&&p<58)y+= (p-53)*5;
      if(p>=58&&p<64)y-= (p-58)*1.4;
      if(p>82&&p<105)y-=Math.sin((p-82)/23*Math.PI)*7;
      if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    ctx.stroke(); phase=(phase+3)%130;
  }
  function startCase(){
    anomaly=$("scpSelect").value;difficulty=$("difficulty").value;
    const c=cases[anomaly]; values={...c.start};seconds=0;interventionCount=0;active=true;paused=false;ended=false;
    $("startScreen").classList.add("hidden");$("gameScreen").classList.remove("hidden");
    $("caseTitle").textContent=c.title;$("incidentText").textContent=c.incident;
    $("observations").innerHTML="";c.observations.forEach(o=>{const li=document.createElement("li");li.textContent=o;$("observations").append(li)});
    $("eventLog").innerHTML="";log("Paciente recibido en sala de contención médica.");log(c.note);
    $("historyText").textContent = `${c.incident} No se dispone de antecedentes médicos verificables. El expediente se mantiene parcialmente restringido por el Departamento de Contención.`;
    ["labHemo","labGas","labMeta"].forEach(id=>$(id).textContent="Pendiente");
    $("labAnomaly").textContent="No analizado";
    document.querySelectorAll(".sim-check").forEach(ch=>ch.checked=false);
    $("checkCount").textContent="0 / 4";
    $("clinicalNotes").value="";
    render();drawECG();
    clearInterval(timer);timer=setInterval(tick,1000);
  }
  function tick(){
    if(!active||paused||ended)return;
    seconds++;$("elapsed").textContent=timeString(seconds);$("clock").textContent=timeString(seconds);
    const factor=difficulty==="hard"?1.35:1;
    // Evolución ficticia: no representa fisiología ni una guía de tratamiento real.
    values.hr += (Math.random()-.43)*2.5*factor;
    values.spo2 -= (Math.random()*.42+.08)*factor;
    values.sys -= (Math.random()*.65+.12)*factor;
    values.dia -= (Math.random()*.35+.05)*factor;
    values.rr += (Math.random()-.35)*.7*factor;
    if(anomaly==="096"&&seconds%15===0){values.hr+=5;values.spo2-=1.5;log("Pico de respuesta anómala registrado.");}
    if(anomaly==="106"&&seconds%18===0){values.temp+=.2;values.sys-=2;log("Deterioro anómalo persistente detectado.");}
    if(anomaly==="173"&&seconds%20===0){values.sys-=2.5;values.hr+=3;log("Indicadores de trauma empeoran.");}
    if(anomaly==="049"&&seconds%16===0){values.spo2-=2;values.rr+=1;log("Alteración respiratoria registrada.");}
    values.hr=Math.max(35,Math.min(190,values.hr));values.spo2=Math.max(55,Math.min(100,values.spo2));
    values.sys=Math.max(45,Math.min(180,values.sys));values.dia=Math.max(25,Math.min(110,values.dia));
    values.rr=Math.max(5,Math.min(45,values.rr));values.temp=Math.max(32,Math.min(42,values.temp));
    render();drawECG();
    if(values.spo2<65||values.sys<55||values.hr<42){finishCase(false);}
  }
  const effects={
    oxygen:{label:"Soporte de oxígeno simulado aplicado.",apply(){values.spo2+=5;values.rr-=1;}},
    monitor:{label:"Constantes reevaluadas. Lecturas actualizadas.",apply(){values.hr+=0;}},
    assessment:{label:"Evaluación primaria de simulación registrada. Se revisan tendencias y respuesta general.",apply(){values.hr-=2;values.rr-=1;}},
    fluids:{label:"Soporte circulatorio ficticio aplicado.",apply(){values.sys+=7;values.dia+=4;}},
    calm:{label:"Estímulos ambientales reducidos.",apply(){values.hr-=9;values.rr-=3;if(anomaly==="096")values.spo2+=2;}},
    defib:{label:"Equipo comprobado. No se detecta indicación en este escenario.",apply(){ }},
    medication:{label:"El módulo farmacológico está bloqueado en esta versión de prueba. No se simulan dosis ni pautas.",apply(){}}
  };
  function useTool(tool){
    if(!active||paused||ended)return;
    const e=effects[tool]; if(!e)return;
    if(tool==="defib"){log(e.label);setModal("DESFIBRILADOR","En este caso ficticio no se ha generado un evento que habilite esta herramienta. La comprobación no aplica una descarga.",[{label:"VOLVER",primary:true,action:()=>{}}]);return;}
    if(tool==="medication"){log(e.label);setModal("MÓDULO FARMACOLÓGICO","La medicación se mantiene como elemento de interfaz. No se incluyen dosis, preparación ni instrucciones de administración.",[{label:"ENTENDIDO",primary:true,action:()=>{}}]);return;}
    e.apply();interventionCount++;values.hr=Math.max(35,Math.min(190,values.hr));values.spo2=Math.min(100,values.spo2);values.sys=Math.min(180,values.sys);values.dia=Math.min(110,values.dia);values.rr=Math.max(5,values.rr);
    render();log(e.label);
  }
  function finishCase(survived){
    if(ended)return;ended=true;active=false;clearInterval(timer);
    const [state]=stateName();
    const title=survived?"CASO FINALIZADO":"PACIENTE PERDIDO";
    const checks=[...document.querySelectorAll(".sim-check")].filter(x=>x.checked).length;
    const summary=`Resultado: ${survived?"el paciente permanece con vida al cierre de la simulación.":"el paciente no ha sobrevivido al escenario."} Estado final: ${state}. Intervenciones realizadas: ${interventionCount}. Lista de control: ${checks}/4. Tiempo: ${timeString(seconds)}.`;
    log(title+".");
    setModal(title,summary,[{label:"VOLVER AL MENÚ",primary:true,action:()=>{ $("gameScreen").classList.add("hidden");$("startScreen").classList.remove("hidden");$("clock").textContent="00:00";}}]);
  }

  function requestLabs(){
    if(!active||paused||ended)return;
    const oxygenBand=values.spo2>=94?"Dentro del objetivo":values.spo2>=88?"Alteración moderada":"Alteración importante";
    $("labHemo").textContent=values.hr>125?"Respuesta de estrés":"Sin alerta destacada";
    $("labGas").textContent=oxygenBand;
    $("labMeta").textContent=values.temp>38.5?"Marcador elevado":values.temp<36?"Marcador bajo":"Sin alerta destacada";
    $("labAnomaly").textContent=`SCP-${anomaly} · Señal detectada`;
    log("Panel analítico ficticio recibido. Resultados añadidos al expediente.");
    document.querySelector('.dock-tab[data-tab="labs"]').click();
  }
  $("labBtn").addEventListener("click",requestLabs);
  document.querySelectorAll(".dock-tab").forEach(tab=>tab.addEventListener("click",()=>{
    document.querySelectorAll(".dock-tab").forEach(t=>t.classList.toggle("active",t===tab));
    document.querySelectorAll(".dock-content").forEach(p=>p.classList.add("hidden"));
    $("tab-"+tab.dataset.tab).classList.remove("hidden");
  }));
  document.querySelectorAll(".sim-check").forEach(ch=>ch.addEventListener("change",()=>{
    const n=[...document.querySelectorAll(".sim-check")].filter(x=>x.checked).length;
    $("checkCount").textContent=`${n} / 4`;
    if(ch.checked)log("Elemento de lista de control marcado.");
  }));
  $("beginBtn").addEventListener("click",startCase);
  document.querySelectorAll(".tool-btn").forEach(btn=>btn.addEventListener("click",()=>useTool(btn.dataset.tool)));
  $("pauseBtn").addEventListener("click",()=>{if(!active||ended)return;paused=true;setModal("CASO EN PAUSA","El tiempo y la evolución del paciente están detenidos.",[{label:"CONTINUAR",primary:true,action:()=>{paused=false;}} ,{label:"FINALIZAR CASO",action:()=>finishCase(false)}]);});
  $("endBtn").addEventListener("click",()=>{if(active&&!ended){paused=true;setModal("¿FINALIZAR EL CASO?","Se cerrará la simulación y se mostrará el resultado actual.",[{label:"SEGUIR TRATANDO",primary:true,action:()=>{paused=false;}},{label:"FINALIZAR",action:()=>finishCase(stateName()[1]!=="bad")}]);}});
  window.addEventListener("resize",()=>{if(canvas){const dpr=window.devicePixelRatio||1;const rect=canvas.getBoundingClientRect();if(rect.width){canvas.width=Math.floor(rect.width*dpr);canvas.height=Math.floor(68*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);}}});
})(); 
