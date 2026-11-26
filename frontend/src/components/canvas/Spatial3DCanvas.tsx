import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { useEditorStore } from '../../stores/useEditorStore';
import {
  RotateCcw,
  Box,
  Eye,
  Lightbulb,
  Grid,
  Layers,
  HelpCircle,
  Move,
  Compass,
} from 'lucide-react';

export const Spatial3DCanvas: React.FC = () => {
  const mountRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const meshGroupRef = useRef<THREE.Group | null>(null);
  const planesGroupRef = useRef<THREE.Group | null>(null);
  const objectsGroupRef = useRef<THREE.Group | null>(null);
  const lightsGroupRef = useRef<THREE.Group | null>(null);

  const {
    roomAnalysis,
    roomImageUrl,
    objects,
    selectedObjectId,
    selectObject,
    updateObject,
  } = useEditorStore();

  const [showWireframe, setShowWireframe] = useState(false);
  const [showPlanes, setShowPlanes] = useState(true);
  const [showLights, setShowLights] = useState(true);
  const [isMeshLoaded, setIsMeshLoaded] = useState(false);
  const [loadingError, setLoadingError] = useState<string | null>(null);
  const [snappedPlaneInfo, setSnappedPlaneInfo] = useState<string | null>(null);

  // Setup Three.js scene, camera, controls, and renderer
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;

    // 1. Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#121212');
    sceneRef.current = scene;

    // 2. Camera aligned with estimated room intrinsics
    const vfov = roomAnalysis?.camera?.vfov_deg || 58;
    const aspect = width / height;
    const camera = new THREE.PerspectiveCamera(vfov, aspect, 0.1, 50);
    // Position slightly back from origin to get a complete view of the reconstructed room
    camera.position.set(0, 0, -0.6);
    camera.lookAt(0, 0, 2.5);
    cameraRef.current = camera;

    // 3. Renderer with antialiasing and depth buffer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // 4. OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0, 2.8);
    controls.maxDistance = 12.0;
    controls.minDistance = 0.2;
    controlsRef.current = controls;

    // 5. Ambient & Directional Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xfff8ee, 1.2);
    dirLight.position.set(1.5, 3.5, 1.0);
    scene.add(dirLight);

    // Groups
    const meshGroup = new THREE.Group();
    scene.add(meshGroup);
    meshGroupRef.current = meshGroup;

    const planesGroup = new THREE.Group();
    scene.add(planesGroup);
    planesGroupRef.current = planesGroup;

    const objectsGroup = new THREE.Group();
    scene.add(objectsGroup);
    objectsGroupRef.current = objectsGroup;

    const lightsGroup = new THREE.Group();
    scene.add(lightsGroup);
    lightsGroupRef.current = lightsGroup;

    // Animation loop
    let animId: number;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    // Resize handler
    const handleResize = () => {
      if (!container || !renderer || !camera) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Load Reconstructed 2.5D GLB Mesh
  useEffect(() => {
    const meshGroup = meshGroupRef.current;
    if (!meshGroup) return;

    // Clear previous mesh
    while (meshGroup.children.length > 0) {
      const child = meshGroup.children[0] as any;
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) child.material.forEach((m: any) => m.dispose());
        else child.material.dispose();
      }
      meshGroup.remove(child);
    }

    const glbUrl = roomAnalysis?.meshGlbUrl;
    if (glbUrl) {
      setIsMeshLoaded(false);
      setLoadingError(null);
      const loader = new GLTFLoader();
      loader.load(
        glbUrl,
        (gltf) => {
          const root = gltf.scene;
          root.traverse((child: any) => {
            if (child.isMesh) {
              child.material.side = THREE.DoubleSide;
              child.material.wireframe = showWireframe;
              child.material.needsUpdate = true;
            }
          });
          meshGroup.add(root);
          setIsMeshLoaded(true);
        },
        undefined,
        (err) => {
          console.error('[Spatial3D] GLB mesh loading failed:', err);
          setLoadingError('Could not load 3D mesh model.');
          createFallbackMesh(meshGroup, roomImageUrl);
        }
      );
    } else if (roomImageUrl) {
      createFallbackMesh(meshGroup, roomImageUrl);
    }
  }, [roomAnalysis?.meshGlbUrl, roomImageUrl, showWireframe]);

  // Fallback textured quad with depth offset
  const createFallbackMesh = (group: THREE.Group, imgUrl: string | null) => {
    if (!imgUrl) return;
    const texLoader = new THREE.TextureLoader();
    texLoader.load(imgUrl, (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      const aspect = texture.image.width / texture.image.height;
      const planeH = 3.2;
      const planeW = planeH * aspect;
      const geom = new THREE.PlaneGeometry(planeW, planeH, 32, 32);
      const mat = new THREE.MeshStandardMaterial({
        map: texture,
        side: THREE.DoubleSide,
        wireframe: showWireframe,
        roughness: 0.8,
      });
      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.set(0, 0, 3.2);
      group.add(mesh);
      setIsMeshLoaded(true);
    });
  };

  // Render Architectural Planes (Floor, Ceiling, Left Wall, Right Wall, Back Wall)
  useEffect(() => {
    const planesGroup = planesGroupRef.current;
    if (!planesGroup) return;

    while (planesGroup.children.length > 0) {
      const child = planesGroup.children[0] as any;
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
      planesGroup.remove(child);
    }

    if (!showPlanes || !roomAnalysis?.planes) return;

    roomAnalysis.planes.forEach((plane) => {
      const [nx, ny, nz] = plane.normal;
      const [cx, cy, cz] = plane.centroid_3d;
      const normalVec = new THREE.Vector3(nx, ny, nz).normalize();

      // Create a visual planar polygon
      const planeSize = plane.type === 'floor' ? 4.5 : plane.type === 'ceiling' ? 4.0 : 3.5;
      const geom = new THREE.PlaneGeometry(planeSize, planeSize, 4, 4);
      const color = new THREE.Color(plane.color || '#60A5FA');

      const mat = new THREE.MeshStandardMaterial({
        color,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
        wireframe: false,
      });

      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.set(cx, cy, cz);

      // Orient mesh to match normal
      const defaultNormal = new THREE.Vector3(0, 0, 1);
      const quat = new THREE.Quaternion().setFromUnitVectors(defaultNormal, normalVec);
      mesh.quaternion.copy(quat);

      // Add thin outline wireframe
      const edges = new THREE.EdgesGeometry(geom);
      const lineMat = new THREE.LineBasicMaterial({ color, linewidth: 2, transparent: true, opacity: 0.7 });
      const wire = new THREE.LineSegments(edges, lineMat);
      mesh.add(wire);

      planesGroup.add(mesh);
    });
  }, [roomAnalysis?.planes, showPlanes]);

  // Render Placed 2D/3D Furniture & Lighting Objects in 3D Scene
  useEffect(() => {
    const objectsGroup = objectsGroupRef.current;
    const lightsGroup = lightsGroupRef.current;
    if (!objectsGroup || !lightsGroup) return;

    // Clear previous objects & lights
    while (objectsGroup.children.length > 0) {
      const child = objectsGroup.children[0] as any;
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
      objectsGroup.remove(child);
    }
    while (lightsGroup.children.length > 0) {
      const child = lightsGroup.children[0] as any;
      lightsGroup.remove(child);
    }

    const roomW = roomAnalysis?.width || 1200;
    const roomH = roomAnalysis?.height || 1200;
    const texLoader = new THREE.TextureLoader();

    objects.forEach((obj) => {
      // Calculate normalized 3D position
      // In camera space: X right, Y down, Z forward
      const zDist = 1.4 + (obj.relativeDepth ?? 0.5) * 3.4; // 1.4m to 4.8m
      const xNorm = (obj.x + obj.width / 2 - roomW / 2) / (roomW / 2);
      const yNorm = (obj.y + obj.height / 2 - roomH / 2) / (roomH / 2);
      
      const x3d = xNorm * 1.5 * (zDist / 2.5);
      const y3d = -yNorm * 1.2 * (zDist / 2.5); // Three.js Y is up, Canvas Y is down
      const z3d = zDist;

      // Object scale
      const worldW = (obj.width / roomW) * 2.8 * (zDist / 2.5);
      const worldH = (obj.height / roomH) * 2.8 * (zDist / 2.5);

      const geom = new THREE.PlaneGeometry(Math.max(0.2, worldW), Math.max(0.2, worldH));

      texLoader.load(obj.imageUrl, (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        const isSelected = obj.id === selectedObjectId;

        const mat = new THREE.MeshStandardMaterial({
          map: texture,
          transparent: true,
          alphaTest: 0.15,
          side: THREE.DoubleSide,
          roughness: 0.5,
          emissive: isSelected ? new THREE.Color('#8B5CF6') : new THREE.Color('#000000'),
          emissiveIntensity: isSelected ? 0.35 : 0.0,
        });

        const mesh = new THREE.Mesh(geom, mat);
        mesh.position.set(x3d, y3d, z3d);
        mesh.userData = { id: obj.id, isSelected };

        // Selection ring
        if (isSelected) {
          const ringGeom = new THREE.RingGeometry(worldW * 0.55, worldW * 0.58, 32);
          const ringMat = new THREE.MeshBasicMaterial({ color: '#8B5CF6', side: THREE.DoubleSide });
          const ringMesh = new THREE.Mesh(ringGeom, ringMat);
          ringMesh.position.set(0, 0, 0.01);
          mesh.add(ringMesh);
        }

        objectsGroup.add(mesh);
      });

      // If object has light configuration enabled, add real 3D PointLight/SpotLight
      if (showLights && obj.lightConfig && obj.lightConfig.enabled) {
        const lightColor = new THREE.Color(obj.lightConfig.color || '#FFE4B5');
        const intensity = (obj.lightConfig.intensity / 100.0) * 12.0;

        const pointLight = new THREE.PointLight(lightColor, intensity, 8.0, 1.2);
        pointLight.position.set(x3d, y3d, z3d - 0.15);
        lightsGroup.add(pointLight);

        // Visual glowing bulb helper
        const bulbGeom = new THREE.SphereGeometry(0.04, 16, 16);
        const bulbMat = new THREE.MeshBasicMaterial({ color: lightColor });
        const bulb = new THREE.Mesh(bulbGeom, bulbMat);
        bulb.position.copy(pointLight.position);
        lightsGroup.add(bulb);
      }
    });
  }, [objects, selectedObjectId, roomAnalysis, showLights]);

  // Handle Raycasting & Surface Snapping on Click
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const container = mountRef.current;
    const camera = cameraRef.current;
    const scene = sceneRef.current;
    if (!container || !camera || !scene) return;

    const rect = container.getBoundingClientRect();
    const mouseX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const mouseY = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(mouseX, mouseY), camera);

    // 1. First test if user clicked an existing 3D placed object
    const objectsGroup = objectsGroupRef.current;
    if (objectsGroup) {
      const objHits = raycaster.intersectObjects(objectsGroup.children, true);
      if (objHits.length > 0) {
        const topHit = objHits[0].object;
        const objectId = topHit.userData?.id;
        if (objectId) {
          selectObject(objectId);
          return;
        }
      }
    }

    // 2. Otherwise test intersection with reconstructed room mesh / planes
    const meshGroup = meshGroupRef.current;
    if (meshGroup) {
      const meshHits = raycaster.intersectObjects(meshGroup.children, true);
      if (meshHits.length > 0) {
        const hit = meshHits[0];
        const normal = hit.face?.normal || new THREE.Vector3(0, 1, 0);

        // Determine surface type from normal
        let surfaceName = 'Floor Plane';
        if (normal.y > 0.45) surfaceName = 'Floor Surface';
        else if (normal.y < -0.45) surfaceName = 'Ceiling Surface';
        else if (normal.x > 0.4) surfaceName = 'Left Wall Surface';
        else if (normal.x < -0.4) surfaceName = 'Right Wall Surface';
        else surfaceName = 'Back Wall Surface';

        setSnappedPlaneInfo(`${surfaceName} (Distance: ${hit.distance.toFixed(2)}m)`);

        // If an object is currently selected, reposition it to the hit location
        if (selectedObjectId) {
          const roomW = roomAnalysis?.width || 1200;
          const roomH = roomAnalysis?.height || 1200;
          const hitZ = hit.point.z;
          const zNorm = Math.max(0.0, Math.min(1.0, (hitZ - 1.4) / 3.4));

          const newX = ((hit.point.x / (1.5 * (hitZ / 2.5))) * (roomW / 2)) + (roomW / 2);
          const newY = ((-hit.point.y / (1.2 * (hitZ / 2.5))) * (roomH / 2)) + (roomH / 2);

          updateObject(selectedObjectId, {
            x: Math.round(newX),
            y: Math.round(newY),
            relativeDepth: Number(zNorm.toFixed(2)),
          });
        }
      }
    }
  };

  // Reset Camera View to Default
  const handleResetCamera = () => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    camera.position.set(0, 0, -0.6);
    controls.target.set(0, 0, 2.8);
    controls.update();
    setSnappedPlaneInfo('Perspective Reset');
    setTimeout(() => setSnappedPlaneInfo(null), 2500);
  };

  return (
    <div className="relative w-full h-full bg-[#121212] select-none overflow-hidden">
      {/* Three.js Canvas Mount */}
      <div
        ref={mountRef}
        onPointerDown={handlePointerDown}
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />

      {/* Top Floating Controls */}
      <div className="absolute top-4 left-4 flex items-center gap-2 z-20">
        <div className="flex items-center gap-1.5 bg-[#1C1C1E]/90 backdrop-blur-md border border-[#333333] rounded-lg px-2.5 py-1.5 shadow-lg">
          <button
            onClick={handleResetCamera}
            className="flex items-center gap-1.5 text-xs text-[#E4E4E7] hover:text-white px-2 py-1 rounded bg-[#27272A] hover:bg-[#323236] transition-colors"
            title="Reset perspective to original room photograph"
          >
            <RotateCcw className="w-3.5 h-3.5 text-accent" />
            <span>Reset View</span>
          </button>

          <div className="w-[1px] h-4 bg-[#333333] mx-1" />

          {/* Wireframe toggle */}
          <button
            onClick={() => setShowWireframe(!showWireframe)}
            className={`flex items-center gap-1 text-xs px-2 py-1 rounded transition-colors ${
              showWireframe ? 'bg-accent/20 text-accent border border-accent/40' : 'text-[#A1A1AA] hover:text-white'
            }`}
            title="Toggle 2.5D triangle mesh wireframe"
          >
            <Grid className="w-3.5 h-3.5" />
            <span>Wireframe</span>
          </button>

          {/* Planes toggle */}
          <button
            onClick={() => setShowPlanes(!showPlanes)}
            className={`flex items-center gap-1 text-xs px-2 py-1 rounded transition-colors ${
              showPlanes ? 'bg-blue-500/20 text-blue-400 border border-blue-500/40' : 'text-[#A1A1AA] hover:text-white'
            }`}
            title="Toggle architectural planes (Floor, Walls, Ceiling)"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Planes ({roomAnalysis?.planes?.length || 0})</span>
          </button>

          {/* Lights toggle */}
          <button
            onClick={() => setShowLights(!showLights)}
            className={`flex items-center gap-1 text-xs px-2 py-1 rounded transition-colors ${
              showLights ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40' : 'text-[#A1A1AA] hover:text-white'
            }`}
            title="Toggle dynamic 3D lighting simulation"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>Lights</span>
          </button>
        </div>
      </div>

      {/* Surface Snapping / Feedback Pill */}
      {snappedPlaneInfo && (
        <div className="absolute top-4 right-4 z-20 flex items-center gap-2 bg-[#1C1C1E]/95 backdrop-blur-md border border-accent/50 rounded-lg px-3 py-1.5 shadow-xl text-xs text-accent">
          <Compass className="w-3.5 h-3.5 animate-spin" />
          <span>{snappedPlaneInfo}</span>
        </div>
      )}

      {/* Reconstructed Room Planes Legend / Info Badge */}
      <div className="absolute bottom-4 left-4 z-20 flex flex-col gap-1.5 bg-[#181818]/90 backdrop-blur-md border border-[#2E2E32] rounded-lg p-3 text-xs max-w-xs shadow-xl">
        <div className="flex items-center justify-between font-medium text-[#E4E4E7] border-b border-[#2E2E32] pb-1.5">
          <span className="flex items-center gap-1.5">
            <Box className="w-3.5 h-3.5 text-accent" />
            2.5D Room Reconstruction
          </span>
          <span className="text-[10px] text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 rounded px-1.5 py-0.5">
            Calibrated
          </span>
        </div>

        <div className="space-y-1 text-[11px] text-[#A1A1AA] pt-1">
          <div className="flex items-center justify-between">
            <span>Camera VFOV:</span>
            <span className="font-mono text-[#F4F4F5]">{roomAnalysis?.camera?.vfov_deg || 58}°</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Focal Length:</span>
            <span className="font-mono text-[#F4F4F5]">fx={roomAnalysis?.camera?.fx || 1082}px</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Architectural Planes:</span>
            <span className="font-mono text-[#F4F4F5]">{roomAnalysis?.planes?.length || 0} extracted</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Furniture Instances:</span>
            <span className="font-mono text-[#F4F4F5]">{objects.length} placed</span>
          </div>
        </div>

        {/* Plane breakdown tags */}
        {roomAnalysis?.planes && roomAnalysis.planes.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-1.5 border-t border-[#2E2E32]">
            {roomAnalysis.planes.map((p) => (
              <span
                key={p.id}
                className="text-[10px] px-1.5 py-0.5 rounded border"
                style={{
                  backgroundColor: `${p.color}15`,
                  borderColor: `${p.color}40`,
                  color: p.color,
                }}
              >
                {p.label}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Orbit Navigation Hint */}
      <div className="absolute bottom-4 right-4 z-20 flex items-center gap-3 bg-[#181818]/80 backdrop-blur-md border border-[#2E2E32] rounded-lg px-3 py-1.5 text-[11px] text-[#A1A1AA]">
        <span className="flex items-center gap-1">
          <Move className="w-3 h-3 text-accent" /> Left click: Orbit
        </span>
        <span className="text-[#444444]">•</span>
        <span>Right click: Pan</span>
        <span className="text-[#444444]">•</span>
        <span>Scroll: Zoom</span>
      </div>
    </div>
  );
};
