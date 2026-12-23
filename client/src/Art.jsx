import React from 'react';

// Original vector illustrations keep the event cards lightweight and offline-friendly.
export function EventArt({ category }) {
  const palette = {
    Technology: ['#c7b8ff', '#5840b8', '#efeaff'],
    Cultural: ['#ffc5a2', '#b94b32', '#fff0d9'],
    Sports: ['#a6e8d3', '#16765f', '#e3fff4'],
    Academic: ['#b8d9ff', '#285aab', '#edf5ff'],
    Community: ['#f4badd', '#a63e78', '#ffeaf6'],
  };
  const [bg, ink, light] = palette[category] || palette.Technology;
  return <svg viewBox="0 0 360 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="360" height="160" fill={bg}/>
    <circle cx="290" cy="30" r="52" fill={light} opacity=".55"/>
    <path d="M0 133 Q80 108 165 137 T360 124 V160 H0Z" fill={ink} opacity=".12"/>
    <g fill={ink} opacity=".65"><path d="M43 38v18m-9-9h18" stroke={ink} strokeWidth="3"/><circle cx="314" cy="105" r="4"/><circle cx="65" cy="102" r="3"/></g>
    {category === 'Technology' ? <g stroke={ink} strokeWidth="4" strokeLinejoin="round">
      <rect x="105" y="28" width="150" height="92" rx="9" fill={light}/>
      <rect x="116" y="39" width="128" height="68" rx="3" fill={ink}/>
      <path d="m157 55-17 17 17 16m46-33 17 17-17 16m-15-38-15 40" fill="none" stroke={light}/>
      <path d="M105 120h150l13 13H92Z" fill={light}/>
    </g> : category === 'Cultural' ? <g stroke={ink} strokeWidth="4" strokeLinejoin="round">
      <path d="M111 47q28 20 63 0v47q-28 44-63 0Z" fill={light}/>
      <path d="m120 69 17 7m15 0 15-7m-43 23q20 19 38-1" fill="none"/>
      <path d="M189 36q30 18 62 0v48q-30 40-62 0Z" fill={ink}/>
      <path d="m197 62 17 6m14 0 15-6m-42 24q18-14 37 0" fill="none" stroke={light}/>
    </g> : category === 'Sports' ? <g stroke={ink} strokeWidth="4">
      <circle cx="180" cy="80" r="51" fill={light}/><path d="m180 55 23 17-9 27h-28l-9-27Z" fill={ink}/>
      <path d="m180 55 0-25m23 42 25-11m-34 38 18 22m-46-22-18 22m9-49-25-11" fill="none"/>
    </g> : category === 'Academic' ? <g stroke={ink} strokeWidth="4" strokeLinejoin="round">
      <path d="M103 44q43-10 77 12 35-22 77-12v70q-41-8-77 12-35-20-77-12Z" fill={light}/>
      <path d="M180 56v70m-61-63q27-2 46 9m-46 8q27-2 46 9m31-17q24-12 45-9m-45 26q24-12 45-9" fill="none"/>
    </g> : <g stroke={ink} strokeWidth="4">
      <circle cx="180" cy="57" r="19" fill={light}/><circle cx="132" cy="70" r="15" fill={light}/><circle cx="228" cy="70" r="15" fill={light}/>
      <path d="M145 121q0-46 35-46t35 46Z" fill={ink}/><path d="M105 119q0-33 27-33 13 0 19 10m104 23q0-33-27-33-13 0-19 10" fill={light}/>
    </g>}
  </svg>;
}

export function CampusArt() {
  return <svg viewBox="0 0 360 210" aria-hidden="true">
    <circle cx="252" cy="57" r="43" fill="#ffcf83"/>
    <path d="M20 177q80-36 151-10t179-13v56H20Z" fill="#a997ef"/>
    <g stroke="#40307e" strokeWidth="3" strokeLinejoin="round">
      <path d="M65 105 180 48l115 57Z" fill="#e9e1ff"/>
      <path d="M76 105h207v67H76Z" fill="#cbbdff"/>
      <path d="M64 105h232v10H64Zm7 65h218v11H71Z" fill="#f2ebff"/>
      {[91,129,168,207,246].map(x => <rect key={x} x={x} y="116" width="17" height="52" rx="2" fill="#f2ebff"/>)}
      <circle cx="180" cy="83" r="11" fill="#a795f5"/>
      <path d="M180 48V20l23 6-23 7" fill="#ffcf83"/>
    </g>
    <g fill="#493689"><path d="M42 169q-28-22 0-51 28 29 0 51m276 0q-23-23 0-47 24 24 0 47"/><path d="M39 151h6v30h-6m276-30h6v30h-6"/></g>
    <path d="M16 183h332" stroke="#40307e" strokeWidth="3"/>
    <g stroke="#f3eaff" strokeWidth="3"><path d="M55 49v14m-7-7h14m248 31v12m-6-6h12"/></g>
  </svg>;
}
