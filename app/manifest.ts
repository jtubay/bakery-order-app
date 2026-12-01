import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
 return {name:"Jonny's Bakery Orders",short_name:"Bakery Orders",start_url:"/",display:"standalone",background_color:"#fcf8f1",theme_color:"#083b7a",icons:[{src:"/jonnys-bakery-logo.jpg",sizes:"any",type:"image/jpeg"}]};
}
