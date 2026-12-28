function g(l,i,n){var e=String(l||""),r=e.match(/^\s*#version\s+[^\n]+\n?/);if(r)e=e.slice(r[0].length);else{var o=e.match(/(^|\n)\s*#version\s+[^\n]+\n?/);o&&(r=o[0].replace(/^\n/,"").trim()+`
`,e=e.replace(o[0],`
`))}var s=!1;n&&(i==="vertex"?e=e.replace(/\battribute\b/g,"in").replace(/\bvarying\b/g,"out"):(e=e.replace(/\bvarying\b/g,"in").replace(/\btexture2D\s*\(/g,"texture(").replace(/\btextureCube\s*\(/g,"texture("),e.indexOf("gl_FragColor")>=0&&(e=e.replace(/\bgl_FragColor\b/g,"faoxomFragColor"),s=!/\bout\s+vec4\s+faoxomFragColor\s*;/.test(e))));var a=n?`#version 300 es
`:r?r[0]:"";if(i==="fragment"){var t=e.match(/\bprecision\s+(?:lowp|mediump|highp)\s+float\s*;/);t?(e=e.replace(t[0],""),a+=t[0]+`
`):a+=`precision highp float;
`,s&&(a+=`out vec4 faoxomFragColor;
`)}return a+e}export{g as a};
