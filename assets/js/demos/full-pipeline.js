function setupPipeline(widget) {
  const hatchId = `${widget.id}-hatch`;
  const C={
    alive:"var(--ds-info-light)",output:"var(--site-accent)",async:"var(--ds-code-light)",
    edge:"var(--ds-info)",edgeOff:"var(--site-muted)",
    alias:["var(--ds-info)","var(--ds-code)","var(--ds-pink)","var(--ds-warn)","var(--ds-teal)","var(--ds-danger)","var(--ds-success)","var(--ds-indigo)"],
    graphBg:"var(--site-bg)",
    textMuted:"var(--site-muted)",
  };

  /* ─── Pipeline data ─── */
  const PIPELINE = {
      passes:[
        {id:0,name:"Shadow Cascade 0",type:"raster",col:0,row:0},
        {id:1,name:"Shadow Cascade 1",type:"raster",col:0,row:1},
        {id:2,name:"Shadow Cascade 2",type:"raster",col:0,row:2},
        {id:3,name:"Depth Pre-Pass",type:"raster",col:1,row:0},
        {id:4,name:"GBuffer",type:"raster",col:2,row:1},
        {id:5,name:"SSAO",type:"compute",col:3,row:0,canAsync:true},
        {id:6,name:"Hi-Z Build",type:"compute",col:2,row:0,canAsync:true},
        {id:7,name:"Light Cull",type:"compute",col:3,row:2,canAsync:true},
        {id:8,name:"Lighting",type:"raster",col:4,row:1},
        {id:9,name:"Volumetrics",type:"compute",col:4,row:0,canAsync:true},
        {id:10,name:"Sky + Fog",type:"raster",col:5,row:0},
        {id:11,name:"Translucent",type:"raster",col:5,row:1},
        {id:12,name:"Bloom Down",type:"compute",col:6,row:0,canAsync:true},
        {id:13,name:"Bloom Up",type:"compute",col:6,row:1,canAsync:true},
        {id:14,name:"TAA",type:"compute",col:7,row:0},
        {id:15,name:"DoF",type:"compute",col:7,row:1,canAsync:true},
        {id:16,name:"Tonemap",type:"compute",col:8,row:0},
        {id:17,name:"UI Overlay",type:"raster",col:9,row:0},
        {id:18,name:"Debug Normals",type:"compute",col:2,row:2},
        {id:19,name:"Debug Colorize",type:"compute",col:4,row:2},
        {id:20,name:"Debug Wire",type:"raster",col:6,row:2}
      ],
      edges:[
        {from:0,to:8,res:"ShadowMap0"},{from:1,to:8,res:"ShadowMap1"},{from:2,to:8,res:"ShadowMap2"},
        {from:3,to:4,res:"DepthBuffer"},{from:3,to:6,res:"DepthBuffer"},{from:3,to:8,res:"DepthBuffer"},{from:3,to:9,res:"DepthBuffer"},{from:3,to:10,res:"DepthBuffer"},{from:3,to:11,res:"DepthBuffer"},
        {from:4,to:5,res:"GBufNormals"},{from:4,to:7,res:"GBufAlbedo"},{from:4,to:8,res:"GBufAlbedo"},{from:4,to:8,res:"GBufNormals"},
        {from:6,to:5,res:"Hi-Z"},{from:6,to:7,res:"Hi-Z"},
        {from:5,to:8,res:"SSAO_Tex"},{from:7,to:8,res:"LightList"},
        {from:8,to:10,res:"HDR Color"},{from:8,to:11,res:"HDR Color"},
        {from:8,to:9,res:"HDR Color"},{from:9,to:10,res:"VolumeScatter"},
        {from:10,to:11,res:"HDR+Sky"},{from:11,to:12,res:"HDR Final"},
        {from:12,to:13,res:"BloomChain"},{from:13,to:14,res:"BloomTex"},
        {from:11,to:14,res:"HDR Final"},{from:14,to:15,res:"TAA Output"},
        {from:14,to:16,res:"TAA Output"},{from:15,to:16,res:"DoF Output"},
        {from:16,to:17,res:"LDR Color"},
        {from:3,to:18,res:"DepthBuffer"},
        {from:18,to:19,res:"Debug Normals"},{from:19,to:20,res:"Debug Color"}
      ],
      outputId:17,
      resources:[
        {name:"ShadowMap0",fmt:"D32",size:"8 MB"},{name:"ShadowMap1",fmt:"D32",size:"8 MB"},
        {name:"ShadowMap2",fmt:"D32",size:"4 MB"},{name:"DepthBuffer",fmt:"D32S8",size:"40 MB"},
        {name:"GBufNormals",fmt:"RGB10A2",size:"32 MB"},{name:"GBufAlbedo",fmt:"RGBA8",size:"32 MB"},
        {name:"Hi-Z",fmt:"R32F",size:"12 MB"},{name:"SSAO_Tex",fmt:"R8",size:"2 MB"},
        {name:"LightList",fmt:"Buffer",size:"1 MB"},{name:"HDR Color",fmt:"RGBA16F",size:"64 MB"},
        {name:"VolumeScatter",fmt:"RGBA16F",size:"8 MB"},{name:"HDR+Sky",fmt:"RGBA16F",size:"64 MB"},
        {name:"HDR Final",fmt:"RGBA16F",size:"64 MB"},{name:"BloomChain",fmt:"RGBA16F",size:"16 MB"},
        {name:"BloomTex",fmt:"RGBA16F",size:"64 MB"},{name:"TAA Output",fmt:"RGBA16F",size:"64 MB"},
        {name:"DoF Output",fmt:"RGBA16F",size:"64 MB"},{name:"LDR Color",fmt:"RGBA8",size:"32 MB"},
        {name:"Debug Normals",fmt:"RGBA8",size:"32 MB"},{name:"Debug Color",fmt:"RGBA8",size:"32 MB"}
      ]
    };
  const { passes, edges, outputId, resources } = PIPELINE;
  const passById = Object.fromEntries(passes.map(pass => [pass.id, pass]));
  const picker = widget.querySelector('[data-demo-part="pipe-pass"]');
  for (const pass of passes) picker.add(new Option(pass.name, pass.id));
  let selectedPass = passes.find(pass => pass.name === "Lighting").id;
  picker.value = String(selectedPass);
  const controls = Object.fromEntries(["topo", "cull", "barriers", "async", "alias"].map(name =>
    [name, widget.querySelector(`[data-demo-part="pipe-cb-${name}"]`)]
  ));
  const feedback = widget.querySelector('[data-demo-part="pipe-detail"]');
  let cachedAlive, cachedBarriers, cachedAlias;

  /* ─── Algorithms ─── */
  function topoSort(ps,es){
    var adj={},inDeg={};
    ps.forEach(function(p){adj[p.id]=[];inDeg[p.id]=0});
    es.forEach(function(e){if(adj[e.from])adj[e.from].push(e.to);if(inDeg[e.to]!==undefined)inDeg[e.to]++});
    var q=ps.filter(function(p){return inDeg[p.id]===0}).map(function(p){return p.id});
    var order=[],i=0;
    while(i<q.length){var c=q[i++];order.push(c);(adj[c]||[]).forEach(function(s){if(--inDeg[s]===0)q.push(s)})}
    return order;
  }

  function cullPasses(order,es){
    var alive=new Set();
    if(order.indexOf(outputId)===-1)return alive;
    alive.add(outputId);
    var rev={};order.forEach(function(id){rev[id]=[]});
    es.forEach(function(e){if(rev[e.to])rev[e.to].push(e.from)});
    var stack=[outputId];
    while(stack.length){var c=stack.pop();(rev[c]||[]).forEach(function(p){if(!alive.has(p)){alive.add(p);stack.push(p)}})}
    return alive;
  }

  function computeBarriers(order,alive,es){
    var st={},b=[];
    order.filter(function(id){return alive.has(id)}).forEach(function(id){
      es.filter(function(e){return e.to===id}).forEach(function(e){var p=st[e.res]||"UNDEFINED";if(p!=="READ"){b.push({pass:id,res:e.res,from:p,to:"READ"});st[e.res]="READ"}});
      es.filter(function(e){return e.from===id}).forEach(function(e){var p=st[e.res]||"UNDEFINED";if(p!=="WRITE"){b.push({pass:id,res:e.res,from:p,to:"WRITE"});st[e.res]="WRITE"}});
    });
    return b;
  }

  function computeAliasing(order,alive,es){
    var oi={};order.forEach(function(id,i){oi[id]=i});
    var lt={};
    es.forEach(function(e){
      if(!alive.has(e.from)||!alive.has(e.to))return;
      if(!lt[e.res])lt[e.res]={first:Infinity,last:-Infinity};
      var fi=oi[e.from]!==undefined?oi[e.from]:Infinity;
      var ti=oi[e.to]!==undefined?oi[e.to]:-Infinity;
      lt[e.res].first=Math.min(lt[e.res].first,fi);
      lt[e.res].last=Math.max(lt[e.res].last,ti);
    });
    var rl=Object.keys(lt).sort(function(a,b){return lt[a].first-lt[b].first});
    var blocks=[],rb={};
    rl.forEach(function(r){
      var l=lt[r],placed=false;
      for(var bi=0;bi<blocks.length;bi++){if(blocks[bi].last<l.first){blocks[bi].resources.push(r);blocks[bi].last=l.last;rb[r]=bi;placed=true;break}}
      if(!placed){rb[r]=blocks.length;blocks.push({resources:[r],first:l.first,last:l.last})}
    });
    return{blocks:blocks,resBlock:rb,totalRes:rl.length,totalBlocks:blocks.length};
  }

  /* ─── SVG helpers ─── */
  function el(tag,attrs){
    var e=document.createElementNS("http://www.w3.org/2000/svg",tag);
    if(attrs){Object.keys(attrs).forEach(function(k){e.setAttribute(k,attrs[k])})}
    return e;
  }
  function svgText(x,y,str,fill,size,weight,anchor){
    var t=el("text",{x:x,y:y,fill:fill,
      "font-family":"ui-monospace,SFMono-Regular,monospace",
      "font-size":size||"11","font-weight":weight||"600","text-anchor":anchor||"middle",
      "dominant-baseline":"central","pointer-events":"none"});
    t.textContent=str;return t;
  }

  /* ─── Minimap ─── */
  const MM_NW=144, MM_NH=38, MM_CG=176, MM_RG=62, MM_PAD=18;

  function renderMinimap(opts){
    var svg=widget.querySelector('[data-demo-part="pipe-minimap"]');
    var allIds=passes.map(function(p){return p.id});
    var order=topoSort(passes,edges);
    var alive=opts.cull?cullPasses(order,edges):new Set(allIds);
    var barriers=opts.barriers?computeBarriers(order,alive,edges):[];
    var aliasInfo=opts.alias?computeAliasing(order,alive,edges):null;
    cachedAlive=alive;cachedBarriers=barriers;cachedAlias=aliasInfo;

    var maxCol=0,maxRow=0;
    passes.forEach(function(p){if(p.col>maxCol)maxCol=p.col;if(p.row>maxRow)maxRow=p.row});

    var W=MM_PAD*2+maxCol*MM_CG+MM_NW+24;
    var H=MM_PAD*2+maxRow*MM_RG+MM_NH+12;
    svg.setAttribute("viewBox","0 0 "+W+" "+H);
    svg.style.width=Math.max(W,600)+"px";
    svg.style.height=H+"px";
    svg.innerHTML="";

    /* Defs: hatch pattern for culled passes */
    var defs=el("defs");
    var hpat=el("pattern",{id:hatchId,width:"6",height:"6",patternUnits:"userSpaceOnUse",patternTransform:"rotate(45)"});
    hpat.append(el("rect",{width:"2",height:"6",fill:"#6b7280",opacity:"0.18"}));
    defs.append(hpat);
    svg.append(defs);

    svg.append(el("rect",{x:0,y:0,width:W,height:H,fill:C.graphBg,rx:6}));
    passes.forEach(function(p){p.mx=MM_PAD+p.col*MM_CG;p.my=MM_PAD+p.row*MM_RG});

    /* Precompute alive-only order for topo badges */
    var aliveOrder=order.filter(function(id){return alive.has(id)});

    /* ── Edges ── */
    edges.forEach(function(e){
      var sp=passById[e.from],dp=passById[e.to];
      if(!sp||!dp)return;
      var both=alive.has(e.from)&&alive.has(e.to);
      var sx=sp.mx+MM_NW,sy=sp.my+MM_NH/2,dx=dp.mx,dy=dp.my+MM_NH/2;
      var cx1=sx+(dx-sx)*.4,cx2=sx+(dx-sx)*.6;
      var pathD="M"+sx+","+sy+" C"+cx1+","+sy+" "+cx2+","+dy+" "+dx+","+dy;
      /* Cross-queue edge (graphics ↔ async) */
      var isCrossQ=opts.async&&both&&((sp.canAsync&&!dp.canAsync)||(!sp.canAsync&&dp.canAsync));
      var highlighted=selectedPass===e.from||selectedPass===e.to;
      var edgeStroke=both?(isCrossQ?"var(--ds-warn)":highlighted?C.edge:C.textMuted):C.edgeOff;
      var attrs={d:pathD,fill:"none",stroke:edgeStroke,
        "stroke-width":both?(isCrossQ?"2":"1.5"):"0.8",
        opacity:both?(highlighted?"0.85":selectedPass!==null?"0.14":isCrossQ?"0.48":"0.32"):"0.13"};
      if(!both)attrs["stroke-dasharray"]="2 3";
      if(isCrossQ)attrs["stroke-dasharray"]="6 3";
      svg.append(el("path",attrs));

    });

    /* ── Nodes ── */
    passes.forEach(function(p){
      var isAlive=alive.has(p.id),isOut=p.id===outputId,isAsync=opts.async&&p.canAsync;
      var isSel=selectedPass===p.id;
      var fill=isOut?C.output:isAsync?C.async:C.alive;
      var g=el("g",{"class":"mm-node", "data-pass":p.id});
      const label = p.name;

      if(!isAlive&&opts.cull){
        /* ── Culled pass: dramatic fade + crosshatch + red X ── */
        g.append(el("rect",{x:p.mx,y:p.my,width:MM_NW,height:MM_NH,rx:5,
          fill:`url(#${hatchId})`,stroke:isSel?"var(--site-accent)":"#4b5563",
          "stroke-width":isSel?"2":"1","stroke-dasharray":isSel?"none":"4 2"}));
        g.append(svgText(p.mx+MM_NW/2,p.my+MM_NH/2,label+" ×","var(--site-muted)","12","600"));
      } else {
        /* ── Active pass ── */
        g.append(el("rect",{x:p.mx,y:p.my,width:MM_NW,height:MM_NH,rx:5,
          fill:"color-mix(in oklab, var(--site-surface), "+fill+" 34%)",
          stroke:isSel?"var(--site-accent)":"none","stroke-width":"2"}));
        g.append(svgText(p.mx+MM_NW/2,p.my+MM_NH/2,label,"#fff","12","600"));

        /* Topo order badge (numbered circle) */
        if(opts.topo&&isAlive){
          var oi=aliveOrder.indexOf(p.id);
          if(oi>=0){
            svg.append(el("circle",{cx:p.mx+MM_NW+3,cy:p.my-1,r:10,
              fill:"var(--site-surface-active)"}));
            svg.append(svgText(p.mx+MM_NW+3,p.my-1,""+(oi+1),"var(--site-ink)","10","650"));
          }
        }

        /* Async queue chip */
        if(isAsync&&isAlive){
          svg.append(svgText(p.mx+MM_NW/2,p.my+MM_NH+9,"ASYNC","var(--ds-code-light)","10","650"));
        }
      }

      /* Alias color bars */
      if(opts.alias&&aliasInfo&&isAlive){
        var seenB=new Set();
        edges.filter(function(ee){return ee.from===p.id||ee.to===p.id}).forEach(function(ee){
          var bi=aliasInfo.resBlock[ee.res];
          if(bi!==undefined&&aliasInfo.blocks[bi].resources.length>1)seenB.add(bi);
        });
        var barArr=Array.from(seenB);
        if(barArr.length>0){
          var bw=MM_NW/barArr.length;
          var by=p.my+MM_NH+(isAsync?16:2);
          barArr.forEach(function(bi,idx){
            svg.append(el("rect",{x:p.mx+idx*bw,y:by,width:bw-1,height:5,rx:1,
              fill:C.alias[bi%C.alias.length],opacity:"0.7"}));
          });
        }
      }

      const mark = svgText(p.mx + MM_NW - 8, p.my + MM_NH/2, "›", C.textMuted, "14", "650");
      mark.setAttribute("class", "pipe-select-mark");
      g.append(mark);
      g.addEventListener("click", () => selectPass(p.id));
      svg.append(g);
    });

  }

  function renderFocus(opts) {
    const pass = passById[selectedPass];
    const info = widget.querySelector('[data-demo-part="pipe-focus-info"]');
    const input = edges.filter(edge => edge.to === pass.id);
    const output = edges.filter(edge => edge.from === pass.id);
    widget.querySelector('[data-demo-part="pipe-focus-title"]').textContent = pass.name;
    const type = !cachedAlive.has(pass.id) ? "Culled · no path to output" :
      opts.async && pass.canAsync ? "Compute queue" : pass.type === "compute" ? "Compute pass on the graphics queue" : "Raster pass on the graphics queue";
    const names = (list, key) => [...new Set(list.map(edge => passById[edge[key]].name))].join(", ");
    info.innerHTML = `<span class="ds-muted">${type}</span>
      <dl class="pipe-neighbors">
        ${input.length ? `<div><dt>Depends on</dt><dd>${names(input, "from")}</dd></div>` : ""}
        ${output.length ? `<div><dt>Used by</dt><dd>${names(output, "to")}</dd></div>` : ""}
      </dl>`;

    const used = [...new Set([...input, ...output].map(edge => edge.res))];
    const rows = used.map(name => {
      const resource = resources.find(item => item.name === name);
      const read = input.some(edge => edge.res === name);
      const write = output.some(edge => edge.res === name);
      const block = opts.alias ? cachedAlias?.resBlock[name] : undefined;
      const blockLabel = block === undefined ? "" : ` · block ${block + 1}`;
      const transitions = cachedBarriers.filter(barrier => barrier.pass === pass.id && barrier.res === name);
      const transitionLabel = transitions.map(barrier => `${barrier.from.toLowerCase()} → ${barrier.to.toLowerCase()}`).join(", ");
      const state = opts.barriers && cachedAlive.has(pass.id) ? transitionLabel || "No state transition" : "";
      return `<tr><td>${name}<span class="pipe-res-detail">${resource.fmt} · ${resource.size}</span></td>
        <td>${read ? '<span class="pipe-res-read">Read</span>' : ""}${read && write ? " / " : ""}${write ? '<span class="pipe-res-write">Write</span>' : ""}${blockLabel}<span class="pipe-res-detail">${state}</span></td></tr>`;
    });
    widget.querySelector('[data-demo-part="pipe-focus-resources"]').innerHTML = rows.length
      ? `<table class="pipe-res-table"><thead><tr><th scope="col">Resource</th><th scope="col">${opts.barriers ? "Access and state transitions" : "Access"}</th></tr></thead><tbody>${rows.join("")}</tbody></table>`
      : "";
  }

  function crossQueueEdges() {
    return edges.filter(edge => {
      const from = passById[edge.from], to = passById[edge.to];
      return cachedAlive.has(from.id) && cachedAlive.has(to.id) && Boolean(from.canAsync) !== Boolean(to.canAsync);
    }).length;
  }

  function render() {
    const opts = Object.fromEntries(Object.entries(controls).map(([name, control]) => [name, control.checked]));
    renderMinimap(opts);
    renderFocus(opts);
    widget.querySelector('[data-demo-part="pipe-stats"]').textContent = `${cachedAlive.size} of ${passes.length} passes kept`;
  }

  function selectPass(id) {
    selectedPass = id;
    picker.value = String(id);
    render();
    widget.querySelector('[data-demo-part="pipe-focus"]').scrollTop = 0;
    const pass = passById[id];
    feedback.textContent = cachedAlive.has(id)
      ? `${pass.name} selected. Highlighted edges link its inputs and consumers.`
      : `${pass.name} is culled because its output never reaches UI Overlay.`;
  }

  const explainFeature = {
    topo: enabled => enabled ? "Numbers show where each pass lands in the compiled order." : "Execution order numbers are hidden.",
    cull: enabled => enabled ? "Three debug passes are culled. Their output never reaches UI Overlay." : "The three debug passes stay in the frame even though nothing uses their output.",
    barriers: enabled => enabled ? `${cachedBarriers.length} transitions across the graph. The selected pass’s transitions appear below.` : "Resource state transitions are hidden.",
    async: enabled => enabled ? `${crossQueueEdges()} dependencies cross queues. Dashed amber edges connect them.` : "All passes run on the graphics queue.",
    alias: enabled => enabled ? `${cachedAlias.totalRes} resources fit in ${cachedAlias.totalBlocks} blocks. Colors mark shared blocks.` : "Each transient resource has its own block.",
  };

  picker.addEventListener("change", () => selectPass(Number(picker.value)));
  for (const [name, control] of Object.entries(controls)) {
    control.addEventListener("change", () => {
      render();
      feedback.textContent = explainFeature[name](control.checked);
    });
  }
  render();
}

for (const widget of document.querySelectorAll('[data-demo="full-pipeline"]')) {
  setupPipeline(widget);
}
