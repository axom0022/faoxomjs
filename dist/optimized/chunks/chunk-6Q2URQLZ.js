function o(l,n){for(var r=n.split("."),e=l,t=0;t<r.length-1&&e;t++)e[r[t]]!==void 0?e=e[r[t]]:e.getObjectByName?e=e.getObjectByName(r[t]):e=null;return{object:e,key:r[r.length-1]}}export{o as a};
