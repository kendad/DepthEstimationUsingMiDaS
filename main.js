const videos=[
    "cook.mp4",
    "ball.mp4",
    // "panda.mp4",
    "earth.mp4"
];

let currentVideoIndex = 0 ;
let video = document.getElementById('video-feed');

function changeVideo(index){
    currentVideoIndex = index;
    // Update shader uniform
    material.uniforms.videoIndex.value = currentVideoIndex;
    //update video src
    video.src = videos[currentVideoIndex];
    video.play();
}

//THREEJS
let scene = new THREE.Scene();

let camera = new THREE.PerspectiveCamera(60,(window.innerWidth/2)/window.innerHeight,0.1,1000);
camera.position.set(0,0,5);

let renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth/2,window.innerHeight);

const threeJSContainer = document.getElementById('three-container');
threeJSContainer.appendChild(renderer.domElement);

//Orbit Controls

let controls = new THREE.OrbitControls(camera,renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;

video.play();

let videoTexture = new THREE.VideoTexture(video);
videoTexture.minFilter = THREE.LinearFilter;
videoTexture.magFilter = THREE.LinearFilter;
videoTexture.format = THREE.RGBAFormat;

//Point Cloud Geometry
const pcd_width = Math.floor(window.innerWidth);
const pcd_height = Math.floor(window.innerHeight);

const totalPoints = pcd_width * pcd_height;
const positions = new Float32Array(totalPoints * 3);
let i = 0;
for(let y=0;y<pcd_height;y++){
    for(let x=0;x<pcd_width;x++){
        positions[i++] = (x/pcd_width - 0.5) * 3.84;
        positions[i++] = (y/pcd_height - 0.5) * 2.16;
        positions[i++] = 0;
    }
}

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));

//shader
const pcdVertShader = `
uniform sampler2D videoTex;
uniform float depthScale;
uniform float pointSize;
uniform vec2 mouse;

varying vec2 vUv;
varying vec4 vColor;

void main(){
    vUv = vec2((position.x/3.84)+0.5,(position.y)/2.16 + 0.5);

    vec2 colorUV = vec2(vUv.x * 0.5, vUv.y);
    vec2 depthUV = vec2(vUv.x*0.5 + 0.5, vUv.y);

    vec4 color = texture2D(videoTex,colorUV);

    float depth = texture2D(videoTex,depthUV).r;

    //positions in camera space
    vec3 worldPos = vec3(position.x,position.y,depth * depthScale);

    //Project to clip space
    vec4 clipPos = projectionMatrix * modelViewMatrix * vec4(worldPos,1.0);
    //get the NDC[-1,1]
    vec3 ndcPos = clipPos.xyz/clipPos.w;

    vColor = color;
    gl_PointSize = pointSize;
    gl_Position = clipPos;
}`;

const pcdFragShader = `
uniform int videoIndex;
varying vec4 vColor;
void main(){
    if(videoIndex == 1){if(vColor.b>0.1){discard;}}
    if(videoIndex == 3){if(vColor.r<0.1 && vColor.g<0.1 && vColor.b<0.1){discard;}}
    gl_FragColor = vColor;
}
`;
const material = new THREE.ShaderMaterial({
    uniforms:{
        videoTex : {value:videoTexture},
        depthScale : {value:0.8},
        pointSize: {value:4.5},
        videoIndex: {value:currentVideoIndex},
        mouse: {value:new THREE.Vector2(0.0,0.0)}
    },
    vertexShader : pcdVertShader,
    fragmentShader : pcdFragShader,
    transparent: true
});

//create new point based on new geometry
let points = new THREE.Points(geometry,material);
scene.add(points);

// Box dimensions
const rectWidth = 4.0;
const rectHeight = 2.3;
const rectDepth = 1.0;

// Create a new geometry without the front face
const boxGeometry = new THREE.BufferGeometry();

const vertices = new Float32Array([
  // Back face
  -rectWidth / 2, -rectHeight / 2, -rectDepth / 2,
   rectWidth / 2, -rectHeight / 2, -rectDepth / 2,
   rectWidth / 2,  rectHeight / 2, -rectDepth / 2,
  -rectWidth / 2,  rectHeight / 2, -rectDepth / 2,
  
  // Left face
  -rectWidth / 2, -rectHeight / 2, -rectDepth / 2,
  -rectWidth / 2, -rectHeight / 2,  rectDepth / 2,
  -rectWidth / 2,  rectHeight / 2,  rectDepth / 2,
  -rectWidth / 2,  rectHeight / 2, -rectDepth / 2,
  
  // Right face
   rectWidth / 2, -rectHeight / 2, -rectDepth / 2,
   rectWidth / 2,  rectHeight / 2, -rectDepth / 2,
   rectWidth / 2,  rectHeight / 2,  rectDepth / 2,
   rectWidth / 2, -rectHeight / 2,  rectDepth / 2,
  
  // Top face
  -rectWidth / 2,  rectHeight / 2, -rectDepth / 2,
  -rectWidth / 2,  rectHeight / 2,  rectDepth / 2,
   rectWidth / 2,  rectHeight / 2,  rectDepth / 2,
   rectWidth / 2,  rectHeight / 2, -rectDepth / 2,
  
  // Bottom face
  -rectWidth / 2, -rectHeight / 2, -rectDepth / 2,
   rectWidth / 2, -rectHeight / 2, -rectDepth / 2,
   rectWidth / 2, -rectHeight / 2,  rectDepth / 2,
  -rectWidth / 2, -rectHeight / 2,  rectDepth / 2,
]);

const indices = new Uint16Array([
  0, 1, 2, 0, 2, 3,
  4, 5, 6, 4, 6, 7,
  8, 9, 10, 8, 10, 11,
  12, 13, 14, 12, 14, 15,
  16, 17, 18, 16, 18, 19,
]);

boxGeometry.setIndex(new THREE.BufferAttribute(indices, 1));
boxGeometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
boxGeometry.computeVertexNormals();

// Create a new material that responds to light
const boxMaterial = new THREE.MeshStandardMaterial({
    color: 0x111111,
    roughness: 0.8,
    metalness: 0.5,
    side: THREE.DoubleSide, // Crucial to see the inside
});

// Create the mesh
const boxMesh = new THREE.Mesh(boxGeometry, boxMaterial);
boxMesh.position.set(0, 0, (rectDepth / 2.2));
scene.add(boxMesh);

// Add a light source to the scene
const ambientLight = new THREE.AmbientLight(0xffffff, 0.5); // soft white light
scene.add(ambientLight);

const pointLight = new THREE.PointLight(0xffffff, 1, 100);
pointLight.position.set(5, 5, 5); // position the light
scene.add(pointLight);

//add mouse move listener
window.addEventListener("mousemove",(event)=>{
    const halfWidth = window.innerWidth/2;
    if(event.x > halfWidth){
        const x = ((event.x-halfWidth)/halfWidth) * 2 - 1 ;
        const y = -(event.y/window.innerHeight) * 2 + 1 ;
        material.uniforms.mouse.value.set(x,y);
    }
});


function animate(){
    requestAnimationFrame(animate);
    
    controls.update();
    renderer.render(scene,camera);
}

animate();