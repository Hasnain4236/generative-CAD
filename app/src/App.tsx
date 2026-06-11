import { useState, useRef, useCallback, useEffect, Fragment } from 'react';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { generateMesh, generateMeshFromImage, type GenerationStatus } from './hunyuan3d';
import { loadGLBAsSingleMesh } from './glb-loader';
import { generatePrecisionCAD } from './cad-generator';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Grid, Box, Sphere, Cylinder, Cone, Torus, TransformControls, Html, Line } from '@react-three/drei';
import { Evaluator, Brush, SUBTRACTION, ADDITION, INTERSECTION } from 'three-bvh-csg';
import * as THREE from 'three';
import { 
  Box as BoxIcon, 
  Circle, 
  Cylinder as CylinderIcon,
  Cone as ConeIcon,
  Torus as TorusIcon,
  MousePointer2,
  Move,
  RotateCw,
  Maximize,
  Grid3X3,
  Download,
  Trash2,
  Undo,
  Redo,
  Wand2,
  Image as ImageIcon,
  Share2,
  Save,
  PenTool,
  Building2,
  Factory,
  Cpu,
  Eye,
  EyeOff,
  Copy,
  Minus,
  Shapes,
  SendHorizontal,
  MessageCircle,
  X,
  Sparkles,
  Magnet as MagnetIcon,
  Ruler
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import './App.css';

// Types
interface CADObject {
  id: string;
  type: 'box' | 'sphere' | 'cylinder' | 'cone' | 'torus' | 'ai-generated' | 'extrusion' | 'revolution' | 'customMesh' | 'group';
  name: string;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  color: string;
  visible: boolean;
  locked: boolean;
  parameters: Record<string, number>;
  aiPrompt?: string;
  aiModelUrl?: string;
  customGeometry?: THREE.BufferGeometry;
  children?: CADObject[]; // Used for nested group objects
}

// --- Gemini 2.5 AI 3D Generation ---
const CAD_SYSTEM_PROMPT = `You are a professional 3D CAD designer and scene composer.
The user will describe a 3D object or scene in natural language.
Your task is to represent that design as an array of JSON CAD primitives using ONLY these types: "box", "sphere", "cylinder", "cone", "torus".

Rules:
- Respond with ONLY a raw JSON array. No markdown, no code fences, no explanations whatsoever.
- Each object must have: type, name, position [x,y,z], rotation [rx,ry,rz] in radians, scale [sx,sy,sz], color (hex string), and parameters.
- parameters for box: { width, height, depth }
- parameters for sphere: { radius }
- parameters for cylinder: { radiusTop, radiusBottom, height }
- parameters for cone: { radius, height }
- parameters for torus: { radius, tube }
- position Y=0 is ground level. Place objects realistically above ground.
- Compose complex objects from multiple primitives (a chair = flat box seat + 4 thin cylinder legs + box back).
- Use 8 to 20 objects to form a detailed, recognizable shape. Be creative and detailed with colors.
- All dimensions should be realistic relative to each other (e.g., table ~0.8m tall, chair seat ~0.45m).

Example output for "a red fire hydrant":
[
  {"type":"cylinder","name":"Base","position":[0,0.15,0],"rotation":[0,0,0],"scale":[1,1,1],"color":"#cc2200","parameters":{"radiusTop":0.3,"radiusBottom":0.35,"height":0.3}},
  {"type":"cylinder","name":"Body","position":[0,0.55,0],"rotation":[0,0,0],"scale":[1,1,1],"color":"#cc2200","parameters":{"radiusTop":0.22,"radiusBottom":0.27,"height":0.5}},
  {"type":"sphere","name":"Cap","position":[0,0.88,0],"rotation":[0,0,0],"scale":[1,0.5,1],"color":"#cc2200","parameters":{"radius":0.22}},
  {"type":"cylinder","name":"Nozzle-L","position":[-0.28,0.48,0],"rotation":[0,0,1.5708],"scale":[1,1,1],"color":"#cc2200","parameters":{"radiusTop":0.07,"radiusBottom":0.07,"height":0.18}},
  {"type":"cylinder","name":"Nozzle-R","position":[0.28,0.48,0],"rotation":[0,0,1.5708],"scale":[1,1,1],"color":"#cc2200","parameters":{"radiusTop":0.07,"radiusBottom":0.07,"height":0.18}}
]`;

// Use Gemini 2.5 Flash for all generation calls
const GEMINI_MODELS = ['gemini-2.5-flash'];

function parseCADObjects(text: string, promptLabel: string): CADObject[] {
  const cleaned = text.replace(/^```[\w]*\n?/, '').replace(/\n?```$/, '').trim();
  const parsed: any[] = JSON.parse(cleaned);
  return parsed.map((obj: any) => ({
    id: `obj-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    type: obj.type as CADObject['type'],
    name: obj.name || obj.type,
    position: (obj.position || [0, 0, 0]) as [number, number, number],
    rotation: (obj.rotation || [0, 0, 0]) as [number, number, number],
    scale: (obj.scale || [1, 1, 1]) as [number, number, number],
    color: obj.color || '#888888',
    visible: true,
    locked: false,
    parameters: obj.parameters || {},
    aiPrompt: promptLabel,
  }));
}

async function generateSceneFromText(
  apiKey: string, prompt: string, designMode: string,
  onStatus?: (msg: string) => void
): Promise<CADObject[]> {
  const genAI = new GoogleGenerativeAI(apiKey);
  const fullPrompt = `${CAD_SYSTEM_PROMPT}\n\nDesign mode context: ${designMode}\n\nUser request: ${prompt}`;

  for (const modelName of GEMINI_MODELS) {
    try {
      onStatus?.(`Using ${modelName}...`);
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent(fullPrompt);
      const text = result.response.text().trim();
      return parseCADObjects(text, prompt);
    } catch (err: any) {
      const is429 = err?.message?.includes('429') || err?.status === 429;
      if (is429 && modelName !== GEMINI_MODELS[GEMINI_MODELS.length - 1]) {
        onStatus?.(`${modelName} rate limited, trying next model...`);
        continue;
      }
      throw err;
    }
  }
  throw new Error('All models failed');
}

async function generateSceneFromSketch(
  apiKey: string, imageBase64: string, designMode: string,
  onStatus?: (msg: string) => void
): Promise<CADObject[]> {
  const genAI = new GoogleGenerativeAI(apiKey);
  const base64Data = imageBase64.split(',')[1];

  for (const modelName of GEMINI_MODELS) {
    try {
      onStatus?.(`Analyzing sketch with ${modelName}...`);
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent([
        { text: `${CAD_SYSTEM_PROMPT}\n\nDesign mode context: ${designMode}\n\nThis is a 2D sketch. Interpret it as a 3D CAD object and return the JSON array of primitives.` },
        { inlineData: { data: base64Data, mimeType: 'image/png' } },
      ]);
      const text = result.response.text().trim();
      return parseCADObjects(text, 'Sketch to 3D');
    } catch (err: any) {
      const is429 = err?.message?.includes('429') || err?.status === 429;
      if (is429 && modelName !== GEMINI_MODELS[GEMINI_MODELS.length - 1]) {
        onStatus?.(`${modelName} rate limited, trying next model...`);
        continue;
      }
      throw err;
    }
  }
  throw new Error('All models failed');
}




// 3D Scene Component
function Scene3D({ 
  objects, 
  selectedIds, 
  onSelectObject, 
  gridVisible, 
  gridSize,
  renderMode,
  transformMode,
  snapEnabled,
  interactionMode,
  measurePoints,
  onMeasureClick,
  onObjectTransform
}: { 
  objects: CADObject[]; 
  selectedIds: string[];
  onSelectObject: (id: string | null, shiftKey?: boolean) => void;
  gridVisible: boolean;
  gridSize: number;
  renderMode: 'solid' | 'wireframe' | 'shaded';
  transformMode: 'translate' | 'rotate' | 'scale' | null;
  snapEnabled: boolean;
  interactionMode: 'select' | 'measure';
  measurePoints: THREE.Vector3[];
  onMeasureClick: (point: THREE.Vector3) => void;
  onObjectTransform: (id: string, updates: Partial<CADObject>) => void;
}) {
  const selectedMeshRef = useRef<THREE.Object3D>(null);
  const renderObject = (obj: CADObject, parentId?: string) => {
    if (!obj.visible) return null;

    const selectionId = parentId || obj.id;
    const isSelected = selectedIds.includes(selectionId);
    const materialProps = {
      color: obj.color,
      wireframe: renderMode === 'wireframe',
      transparent: renderMode === 'shaded' && !isSelected,
      opacity: renderMode === 'shaded' ? 0.7 : 1,
    };

    const commonProps = {
      position: obj.position,
      rotation: obj.rotation,
      scale: obj.scale,
      onClick: (e: any) => {
        e.stopPropagation();
        if (interactionMode === 'measure') {
          onMeasureClick(e.point);
        } else {
          onSelectObject(selectionId, e.shiftKey);
        }
      },
    };

    switch (obj.type) {
      case 'box':
        return (
          <group key={obj.id}>
            <Box {...commonProps} args={[obj.parameters.width || 1, obj.parameters.height || 1, obj.parameters.depth || 1]}>
              <meshStandardMaterial {...materialProps} />
            </Box>
            {isSelected && (
              <Box 
                position={obj.position} 
                rotation={obj.rotation}
                scale={[obj.scale[0] * 1.05, obj.scale[1] * 1.05, obj.scale[2] * 1.05]}
                args={[obj.parameters.width || 1, obj.parameters.height || 1, obj.parameters.depth || 1]}
              >
                <meshBasicMaterial color="#00ff00" wireframe transparent opacity={0.3} />
              </Box>
            )}
          </group>
        );
      case 'sphere':
        return (
          <group key={obj.id}>
            <Sphere {...commonProps} args={[obj.parameters.radius || 0.5, 32, 32]}>
              <meshStandardMaterial {...materialProps} />
            </Sphere>
            {isSelected && (
              <Sphere 
                position={obj.position} 
                rotation={obj.rotation}
                scale={[obj.scale[0] * 1.05, obj.scale[1] * 1.05, obj.scale[2] * 1.05]}
                args={[obj.parameters.radius || 0.5, 32, 32]}
              >
                <meshBasicMaterial color="#00ff00" wireframe transparent opacity={0.3} />
              </Sphere>
            )}
          </group>
        );
      case 'cylinder':
        return (
          <group key={obj.id}>
            <Cylinder {...commonProps} args={[obj.parameters.radiusTop || 0.5, obj.parameters.radiusBottom || 0.5, obj.parameters.height || 1, 32]}>
              <meshStandardMaterial {...materialProps} />
            </Cylinder>
            {isSelected && (
              <Cylinder 
                position={obj.position} 
                rotation={obj.rotation}
                scale={[obj.scale[0] * 1.05, obj.scale[1] * 1.05, obj.scale[2] * 1.05]}
                args={[obj.parameters.radiusTop || 0.5, obj.parameters.radiusBottom || 0.5, obj.parameters.height || 1, 32]}
              >
                <meshBasicMaterial color="#00ff00" wireframe transparent opacity={0.3} />
              </Cylinder>
            )}
          </group>
        );
      case 'cone':
        return (
          <group key={obj.id}>
            <Cone {...commonProps} args={[obj.parameters.radius || 0.5, obj.parameters.height || 1, 32]}>
              <meshStandardMaterial {...materialProps} />
            </Cone>
            {isSelected && (
              <Cone 
                position={obj.position} 
                rotation={obj.rotation}
                scale={[obj.scale[0] * 1.05, obj.scale[1] * 1.05, obj.scale[2] * 1.05]}
                args={[obj.parameters.radius || 0.5, obj.parameters.height || 1, 32]}
              >
                <meshBasicMaterial color="#00ff00" wireframe transparent opacity={0.3} />
              </Cone>
            )}
          </group>
        );
      case 'torus':
        return (
          <group key={obj.id}>
            <Torus {...commonProps} args={[obj.parameters.radius || 1, obj.parameters.tube || 0.4, 16, 100]}>
              <meshStandardMaterial {...materialProps} />
            </Torus>
            {isSelected && (
              <Torus 
                position={obj.position} 
                rotation={obj.rotation}
                scale={[obj.scale[0] * 1.05, obj.scale[1] * 1.05, obj.scale[2] * 1.05]}
                args={[obj.parameters.radius || 1, obj.parameters.tube || 0.4, 16, 100]}
              >
                <meshBasicMaterial color="#00ff00" wireframe transparent opacity={0.3} />
              </Torus>
            )}
          </group>
        );
      case 'group':
        return (
          <group 
            key={obj.id} 
            position={obj.position} 
            rotation={obj.rotation} 
            scale={obj.scale}
          >
            {obj.children?.map((child) => (
              <Fragment key={child.id}>
                {renderObject(child, obj.id)}
              </Fragment>
            ))}
          </group>
        );
      case 'customMesh':
        return (
          <group key={obj.id}>
            {obj.customGeometry && (
              <>
                <mesh {...commonProps} geometry={obj.customGeometry}>
                  <meshStandardMaterial {...materialProps} />
                </mesh>
                {isSelected && (
                  <mesh
                    position={obj.position}
                    rotation={obj.rotation}
                    scale={[obj.scale[0] * 1.05, obj.scale[1] * 1.05, obj.scale[2] * 1.05]}
                    geometry={obj.customGeometry}
                  >
                    <meshBasicMaterial color="#00ff00" wireframe transparent opacity={0.3} />
                  </mesh>
                )}
              </>
            )}
          </group>
        );
      default:
        return null;
    }
  };

  // Find the selected object for transform controls
  // Only attach transform controls if exactly one object is selected
  const selectedObj = selectedIds.length === 1 ? objects.find(o => o.id === selectedIds[0]) : null;

  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[10, 10, 5]} intensity={1} castShadow />
      <pointLight position={[-10, -10, -10]} intensity={0.5} />
      
      {gridVisible && (
        <Grid
          position={[0, -0.01, 0]}
          args={[100, 100]}
          cellSize={gridSize}
          cellThickness={0.5}
          cellColor="#444444"
          sectionSize={gridSize * 5}
          sectionThickness={1}
          sectionColor="#666666"
          fadeDistance={50}
          fadeStrength={1}
          infiniteGrid
        />
      )}
      
      {/* Invisible Floor for measuring on the grid */}
      {interactionMode === 'measure' && (
        <mesh 
          rotation={[-Math.PI / 2, 0, 0]} 
          position={[0, -0.01, 0]}
          onClick={(e) => {
            e.stopPropagation();
            onMeasureClick(e.point);
          }}
        >
          <planeGeometry args={[100, 100]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {/* Measuring visuals */}
      {measurePoints.map((p, i) => (
         <mesh key={`mp-${i}`} position={p}>
           <sphereGeometry args={[0.08, 16, 16]} />
           <meshBasicMaterial color="#ef4444" depthTest={false} transparent />
         </mesh>
      ))}
      {measurePoints.length === 2 && (
         <>
           <Line 
             points={[measurePoints[0], measurePoints[1]]} 
             color="#ef4444" 
             lineWidth={3}
             depthTest={false} 
           />
           <Html position={measurePoints[0].clone().lerp(measurePoints[1], 0.5)} center zIndexRange={[100, 0]}>
             <div className="bg-black/80 text-white px-2 py-1 rounded shadow text-xs font-mono whitespace-nowrap pointer-events-none">
               {measurePoints[0].distanceTo(measurePoints[1]).toFixed(2)}m
             </div>
           </Html>
         </>
      )}

      {objects.map(obj => renderObject(obj))}

      {/* Transform Gizmo for selected object */}
      {selectedObj && transformMode && (
        <TransformControls
          mode={transformMode}
          object={selectedMeshRef.current || undefined}
          translationSnap={snapEnabled ? 1 : null}
          rotationSnap={snapEnabled ? Math.PI / 12 : null}
          scaleSnap={snapEnabled ? 0.1 : null}
          onMouseUp={() => {
            if (selectedMeshRef.current && selectedObj) {
              const obj3d = selectedMeshRef.current;
              onObjectTransform(selectedObj.id, {
                position: [obj3d.position.x, obj3d.position.y, obj3d.position.z],
                rotation: [obj3d.rotation.x, obj3d.rotation.y, obj3d.rotation.z],
                scale: [obj3d.scale.x, obj3d.scale.y, obj3d.scale.z],
              });
            }
          }}
        />
      )}

      {/* Invisible mesh that follows the selected object — as TransformControls target */}
      {selectedObj && transformMode && (
        <mesh
          ref={selectedMeshRef}
          position={selectedObj.position}
          rotation={selectedObj.rotation}
          scale={selectedObj.scale}
          visible={false}
        >
          <boxGeometry args={[0.01, 0.01, 0.01]} />
        </mesh>
      )}
      
      <OrbitControls 
        makeDefault 
        enablePan={true}
        enableZoom={true}
        enableRotate={true}
      />
    </>
  );
}

// 2D Sketch Canvas Component
function SketchCanvas({ 
  onSketchComplete, 
  width = 400, 
  height = 400 
}: { 
  onSketchComplete: (imageData: string) => void;
  width?: number;
  height?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [tool, setTool] = useState<'pen' | 'line' | 'rectangle' | 'circle' | 'eraser'>('pen');
  const [startPoint, setStartPoint] = useState<{ x: number; y: number } | null>(null);

  const getCoordinates = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const coords = getCoordinates(e);
    setIsDrawing(true);
    setStartPoint(coords);
    
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    ctx.beginPath();
    ctx.moveTo(coords.x, coords.y);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !startPoint) return;

    const coords = getCoordinates(e);

    ctx.strokeStyle = tool === 'eraser' ? '#ffffff' : '#000000';
    ctx.lineWidth = tool === 'eraser' ? 20 : 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (tool === 'pen' || tool === 'eraser') {
      ctx.lineTo(coords.x, coords.y);
      ctx.stroke();
    }
  };

  const stopDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !startPoint) return;
    
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const coords = getCoordinates(e);

    if (tool === 'line') {
      ctx.beginPath();
      ctx.moveTo(startPoint.x, startPoint.y);
      ctx.lineTo(coords.x, coords.y);
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (tool === 'rectangle') {
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2;
      ctx.strokeRect(
        startPoint.x,
        startPoint.y,
        coords.x - startPoint.x,
        coords.y - startPoint.y
      );
    } else if (tool === 'circle') {
      const radius = Math.sqrt(
        Math.pow(coords.x - startPoint.x, 2) + Math.pow(coords.y - startPoint.y, 2)
      );
      ctx.beginPath();
      ctx.arc(startPoint.x, startPoint.y, radius, 0, 2 * Math.PI);
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    setIsDrawing(false);
    setStartPoint(null);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  const convertTo3D = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const imageData = canvas.toDataURL('image/png');
    onSketchComplete(imageData);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-1 flex-wrap">
        {(['pen', 'line', 'rectangle', 'circle', 'eraser'] as const).map((t) => (
          <Button
            key={t}
            variant={tool === t ? 'default' : 'outline'}
            size="sm"
            onClick={() => setTool(t)}
            className="capitalize"
          >
            {t === 'pen' && <PenTool className="w-4 h-4" />}
            {t === 'line' && <Minus className="w-4 h-4" />}
            {t === 'rectangle' && <BoxIcon className="w-4 h-4" />}
            {t === 'circle' && <Circle className="w-4 h-4" />}
            {t === 'eraser' && <Trash2 className="w-4 h-4" />}
          </Button>
        ))}
      </div>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        onMouseDown={startDrawing}
        onMouseMove={draw}
        onMouseUp={stopDrawing}
        onMouseLeave={stopDrawing}
        className="border border-border rounded-lg cursor-crosshair bg-white"
        style={{ width: '100%', maxWidth: width }}
      />
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={clearCanvas} className="flex-1">
          <Trash2 className="w-4 h-4 mr-2" />
          Clear
        </Button>
        <Button size="sm" onClick={convertTo3D} className="flex-1">
          <Wand2 className="w-4 h-4 mr-2" />
          Convert to 3D
        </Button>
      </div>
    </div>
  );
}

// Main App Component
function App() {
  // Scene State
  const [objects, setObjects] = useState<CADObject[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [gridVisible, setGridVisible] = useState(true);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const gridSize = 1;
  const [viewMode, setViewMode] = useState<'perspective' | 'orthographic'>('perspective');
  const [renderMode, setRenderMode] = useState<'solid' | 'wireframe' | 'shaded'>('solid');
  
  // Measurement State
  const [interactionMode, setInteractionMode] = useState<'select' | 'measure'>('select');
  const [measurePoints, setMeasurePoints] = useState<THREE.Vector3[]>([]);

  const handleMeasureClick = useCallback((point: THREE.Vector3) => {
    setMeasurePoints(prev => {
      if (prev.length >= 2) return [point];
      return [...prev, point];
    });
  }, []);
  
  // UI State
  const [activeTab, setActiveTab] = useState('3d-view');
  const [activeDesignMode, setActiveDesignMode] = useState<'architecture' | 'mechanical' | 'civil'>('mechanical');
  const [showAIGenerator, setShowAIGenerator] = useState(false);
  const [showSketchDialog, setShowSketchDialog] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  // Generation mode: 'precision' = Gemini CAD code, 'mesh' = Shap-E/Hunyuan mesh
  const [genMode, setGenMode] = useState<'precision' | 'mesh'>('precision');
  const [generationProgress, setGenerationProgress] = useState(0);
  const [generationStatus, setGenerationStatus] = useState('');

  // Transform mode: null = select only, 'translate'/'rotate'/'scale' = gizmo active
  const [transformMode, setTransformMode] = useState<'translate' | 'rotate' | 'scale' | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // CSG boolean tool selection state
  const [csgToolId, setCsgToolId] = useState<string>('');

  // Chat copilot state
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<{role: 'user' | 'ai'; text: string}[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // API Key (Gemini)
  const [apiKey, setApiKey] = useState<string>(() => {
    return localStorage.getItem('gemini_api_key') || import.meta.env.VITE_GEMINI_API_KEY || '';
  });

  useEffect(() => {
    if (apiKey) localStorage.setItem('gemini_api_key', apiKey);
  }, [apiKey]);
  
  // History for undo/redo
  const [history, setHistory] = useState<CADObject[][]>([[]]);
  const [historyIndex, setHistoryIndex] = useState(0);

  // Selected object(s)
  const selectedObjects = objects.filter(obj => selectedIds.includes(obj.id));
  const selectedObject = selectedObjects.length === 1 ? selectedObjects[0] : null;

  // Handle object selection logic (supports shift+click for multi-select)
  const handleSelectObject = (id: string | null, shiftKey: boolean = false) => {
    if (id === null) {
      setSelectedIds([]);
      return;
    }
    if (shiftKey) {
      setSelectedIds(prev => prev.includes(id) ? prev.filter(sId => sId !== id) : [...prev, id]);
    } else {
      setSelectedIds([id]);
    }
  };

  // Add object to history
  const addToHistory = useCallback((newObjects: CADObject[]) => {
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push([...newObjects]);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  }, [history, historyIndex]);

  // Undo
  const undo = () => {
    if (historyIndex > 0) {
      setHistoryIndex(historyIndex - 1);
      setObjects([...history[historyIndex - 1]]);
    }
  };

  // Redo
  const redo = () => {
    if (historyIndex < history.length - 1) {
      setHistoryIndex(historyIndex + 1);
      setObjects([...history[historyIndex + 1]]);
    }
  };

  // Add primitive object
  const addPrimitive = (type: CADObject['type']) => {
    // Smart Spawning: Calculate Y offset to sit flush on grid
    let yPos = 0;
    if (type === 'box') yPos = 1; // height 2 / 2
    else if (type === 'sphere') yPos = 1; // radius 1
    else if (type === 'cylinder') yPos = 1; // height 2 / 2
    else if (type === 'cone') yPos = 1; // height 2 / 2
    else if (type === 'torus') yPos = 0.4; // tube 0.4
    
    // Smart Spawning: Find free space to prevent clipping
    let xOffset = 0;
    let zOffset = 0;
    const checkOccupied = (x: number, z: number) => {
      return objects.some(o => Math.abs(o.position[0] - x) < 0.1 && Math.abs(o.position[2] - z) < 0.1);
    };

    while (checkOccupied(xOffset, zOffset)) {
      xOffset += 2.5;
      if (xOffset > 7.5) {
        xOffset = 0;
        zOffset += 2.5;
      }
    }

    const newObject: CADObject = {
      id: `obj-${Date.now()}`,
      type,
      name: `${type}-${objects.length + 1}`,
      position: [xOffset, yPos, zOffset],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0'),
      visible: true,
      locked: false,
      parameters: {
        width: 2,
        height: 2,
        depth: 2,
        radius: 1,
        radiusTop: 1,
        radiusBottom: 1,
        tube: 0.4,
      }
    };
    const newObjects = [...objects, newObject];
    setObjects(newObjects);
    addToHistory(newObjects);
    handleSelectObject(newObject.id);
    toast.success(`Added ${type}`);
  };

  // Update object
  const updateObject = (id: string, updates: Partial<CADObject>) => {
    const newObjects = objects.map(obj => 
      obj.id === id ? { ...obj, ...updates } : obj
    );
    setObjects(newObjects);
    addToHistory(newObjects);
  };

  // Delete objects
  const deleteObjects = (ids: string[]) => {
    const newObjects = objects.filter(obj => !ids.includes(obj.id));
    if (newObjects.length !== objects.length) {
      setObjects(newObjects);
      addToHistory(newObjects);
      setSelectedIds(prev => prev.filter(sId => !ids.includes(sId)));
      toast.success(`${ids.length} object(s) deleted`);
    }
  };

  // Duplicate objects
  const duplicateObjects = (ids: string[]) => {
    const newObjects = [...objects];
    const newSelectedIds: string[] = [];

    const deepCloneChildren = (children?: CADObject[]): CADObject[] | undefined => {
      if (!children) return undefined;
      return children.map(c => ({
        ...c,
        id: `obj-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        children: deepCloneChildren(c.children)
      }));
    };

    ids.forEach(id => {
      const objToCopy = objects.find(o => o.id === id);
      if (!objToCopy) return;
      
      const newObject: CADObject = {
        ...objToCopy,
        id: `obj-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        name: `${objToCopy.name} Copy`,
        position: [
          objToCopy.position[0] + 1,
          objToCopy.position[1],
          objToCopy.position[2] + 1,
        ] as [number, number, number],
        children: deepCloneChildren(objToCopy.children)
      };
      
      newObjects.push(newObject);
      newSelectedIds.push(newObject.id);
    });

    if (newSelectedIds.length > 0) {
      setObjects(newObjects);
      addToHistory(newObjects);
      setSelectedIds(newSelectedIds);
      toast.success(`${newSelectedIds.length} object(s) duplicated`);
    }
  };

  // Group objects
  const handleGroupObjects = () => {
    if (selectedIds.length < 2) return;
    const objectsToGroup = objects.filter(o => selectedIds.includes(o.id));
    
    // Create new group object
    const newGroup: CADObject = {
      id: `group-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      type: 'group',
      name: `Group (${objectsToGroup.length})`,
      position: [0, 0, 0], // Group transform origin
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: '#ffffff',
      visible: true,
      locked: false,
      parameters: {},
      children: objectsToGroup
    };

    // Remove grouped items from root scene, add group
    const newObjects = objects.filter(o => !selectedIds.includes(o.id));
    newObjects.push(newGroup);

    setObjects(newObjects);
    addToHistory(newObjects);
    setSelectedIds([newGroup.id]);
    toast.success('Objects grouped');
  };

  // Ungroup object
  const handleUngroupObject = () => {
    if (selectedIds.length !== 1) return;
    const group = objects.find(o => o.id === selectedIds[0]);
    if (!group || group.type !== 'group' || !group.children) return;

    // Remove group from scene, add children back
    const newObjects = objects.filter(o => o.id !== group.id);
    
    // Convert children transforms from local space to actual world space
    const groupObj = new THREE.Group();
    groupObj.position.set(...group.position);
    groupObj.rotation.set(...group.rotation);
    groupObj.scale.set(...group.scale);
    groupObj.updateMatrixWorld(true);

    const ungroupedChildren = group.children.map(child => {
       const childObj = new THREE.Object3D();
       childObj.position.set(...child.position);
       childObj.rotation.set(...child.rotation);
       childObj.scale.set(...child.scale);
       
       groupObj.add(childObj);
       groupObj.updateMatrixWorld(true);

       const worldPos = new THREE.Vector3();
       const worldQuat = new THREE.Quaternion();
       const worldScale = new THREE.Vector3();

       childObj.getWorldPosition(worldPos);
       childObj.getWorldQuaternion(worldQuat);
       childObj.getWorldScale(worldScale);
       
       const euler = new THREE.Euler().setFromQuaternion(worldQuat);

       return {
         ...child,
         id: `obj-${Date.now()}-${Math.random().toString(36).slice(2)}`, // Assign new root IDs to avoid collisions
         position: [worldPos.x, worldPos.y, worldPos.z] as [number, number, number],
         rotation: [euler.x, euler.y, euler.z] as [number, number, number],
         scale: [worldScale.x, worldScale.y, worldScale.z] as [number, number, number],
       };
    });

    newObjects.push(...ungroupedChildren);
    setObjects(newObjects);
    addToHistory(newObjects);
    setSelectedIds([]); // Clear selection so the visual "detachment" is obvious
    toast.success('Objects ungrouped');
  };

  // AI Generate — supports both Gemini primitives and Hunyuan3D mesh
  const handleAIGenerate = async () => {
    if (!aiPrompt.trim()) {
      toast.error('Please enter a prompt');
      return;
    }

    setIsGenerating(true);
    setGenerationProgress(0);

    if (genMode === 'precision') {
      // --- AI CAD via Gemini code generation ---
      if (!apiKey.trim()) {
        toast.error('Gemini API key required for AI CAD');
        setIsGenerating(false);
        return;
      }
      try {
        const parts = await generatePrecisionCAD(apiKey, aiPrompt, (msg, progress) => {
          setGenerationStatus(msg);
          setGenerationProgress(progress);
        });

        const generatedObjects: CADObject[] = parts.map((part, i) => ({
          id: `obj-${Date.now()}-${i}-${Math.random().toString(36).slice(2)}`,
          type: 'customMesh' as const,
          name: part.name,
          position: part.position,
          rotation: part.rotation || [0, 0, 0] as [number, number, number],
          scale: [1, 1, 1] as [number, number, number],
          color: part.color,
          visible: true,
          locked: false,
          parameters: {},
          customGeometry: part.geometry,
          aiPrompt: aiPrompt,
        }));

        const newObjects = [...objects, ...generatedObjects];
        setObjects(newObjects);
        addToHistory(newObjects);
        setSelectedIds(generatedObjects.map(o => o.id));
        setShowAIGenerator(false);
        toast.success(`✨ AI CAD: ${generatedObjects.length} parts generated!`);
      } catch (error: any) {
        console.error('AI CAD error:', error);
        toast.error(error?.message || 'AI CAD generation failed. Try simpler prompt.');
      } finally {
        setIsGenerating(false);
        setGenerationProgress(0);
        setGenerationStatus('');
        setAiPrompt('');
      }
    } else if (genMode === 'mesh') {
      // --- Hunyuan3D / Shap-E mesh generation ---
      setGenerationStatus('Starting AI mesh generation...');
      try {
        const result = await generateMesh(aiPrompt, (status: GenerationStatus) => {
          setGenerationStatus(status.message);
          if (status.progress !== undefined) setGenerationProgress(status.progress);
        });

        if (result.source === 'gemini-fallback' || !result.glbData) {
          // Fallback to Gemini primitives
          toast.info('Mesh generation unavailable, using Gemini primitives...');
          if (!apiKey.trim()) {
            toast.error('Gemini API key required for fallback generation');
            return;
          }
          setGenerationStatus('Falling back to Gemini primitives...');
          const generatedObjects = await generateSceneFromText(apiKey, aiPrompt, activeDesignMode);
          setGenerationProgress(100);
          setGenerationStatus(`Generated ${generatedObjects.length} objects!`);
          const newObjects = [...objects, ...generatedObjects];
          setObjects(newObjects);
          addToHistory(newObjects);
          setSelectedIds(generatedObjects.map(o => o.id));
          setShowAIGenerator(false);
          toast.success(`✨ Generated ${generatedObjects.length} objects (Gemini fallback)`);
        } else {
          // Load the GLB mesh into the scene
          setGenerationStatus('Loading 3D mesh into scene...');
          setGenerationProgress(90);
          const loadedMesh = await loadGLBAsSingleMesh(result.glbData, aiPrompt.slice(0, 30));
          
          const newObject: CADObject = {
            id: `obj-${Date.now()}-${Math.random().toString(36).slice(2)}`,
            type: 'customMesh',
            name: `AI: ${aiPrompt.slice(0, 25)}`,
            position: loadedMesh.position,
            rotation: [0, 0, 0],
            scale: [1, 1, 1],
            color: loadedMesh.color,
            visible: true,
            locked: false,
            parameters: {},
            customGeometry: loadedMesh.geometry,
            aiPrompt: aiPrompt,
          };

          setGenerationProgress(100);
          setGenerationStatus(`Mesh loaded from ${result.source}!`);
          const newObjects = [...objects, newObject];
          setObjects(newObjects);
          addToHistory(newObjects);
          setSelectedIds([newObject.id]);
          setShowAIGenerator(false);
          toast.success(`✨ 3D mesh generated via ${result.source}!`);
        }
      } catch (error: any) {
        console.error('Mesh generation error:', error);
        toast.error(error?.message || 'Mesh generation failed. Try Quick mode.');
      } finally {
        setIsGenerating(false);
        setGenerationProgress(0);
        setGenerationStatus('');
        setAiPrompt('');
      }
    } else {
      // --- Gemini JSON primitives (original "quick" mode) ---
      if (!apiKey.trim()) {
        toast.error('Please enter your Gemini API key');
        setIsGenerating(false);
        return;
      }
      setGenerationStatus('Connecting to Gemini AI...');

      const progressInterval = setInterval(() => {
        setGenerationProgress(prev => {
          if (prev < 30) { setGenerationStatus('Analyzing your prompt...'); return prev + 5; }
          if (prev < 60) { setGenerationStatus('Designing 3D geometry...'); return prev + 4; }
          if (prev < 85) { setGenerationStatus('Composing scene objects...'); return prev + 3; }
          return prev;
        });
      }, 400);

      try {
        const generatedObjects = await generateSceneFromText(apiKey, aiPrompt, activeDesignMode);

        clearInterval(progressInterval);
        setGenerationProgress(100);
        setGenerationStatus(`Generated ${generatedObjects.length} objects!`);

        const newObjects = [...objects, ...generatedObjects];
        setObjects(newObjects);
        addToHistory(newObjects);
        setSelectedIds(generatedObjects.map(o => o.id));
        setShowAIGenerator(false);
        toast.success(`✨ Generated ${generatedObjects.length} objects from AI!`);
      } catch (error: any) {
        clearInterval(progressInterval);
        console.error('Gemini error:', error);
        const msg = error?.message?.includes('API_KEY') ? 'Invalid API key.' :
          error?.message?.includes('JSON') ? 'AI returned unexpected format. Try rephrasing.' :
          error?.message || 'Generation failed. Try again.';
        toast.error(msg);
      } finally {
        setIsGenerating(false);
        setGenerationProgress(0);
        setGenerationStatus('');
        setAiPrompt('');
      }
    }
  };

  // Handle sketch to 3D — Gemini Vision powered
  const handleSketchTo3D = async (imageData: string) => {
    setShowSketchDialog(false);

    if (!apiKey.trim()) {
      toast.error('Please set your Gemini API key first (AI Tools panel)');
      return;
    }

    setIsGenerating(true);
    setGenerationProgress(0);
    setGenerationStatus('Analyzing sketch with Gemini Vision...');

    const progressInterval = setInterval(() => {
      setGenerationProgress(prev => Math.min(prev + 6, 85));
    }, 500);

    try {
      const generatedObjects = await generateSceneFromSketch(apiKey, imageData, activeDesignMode);

      clearInterval(progressInterval);
      setGenerationProgress(100);

      const newObjects = [...objects, ...generatedObjects];
      setObjects(newObjects);
      addToHistory(newObjects);
      setSelectedIds(generatedObjects.map(o => o.id));
      toast.success(`✨ Sketch converted to ${generatedObjects.length} 3D objects!`);
    } catch (error: any) {
      clearInterval(progressInterval);
      console.error('Sketch to 3D error:', error);
      toast.error('Failed to convert sketch. Try again.');
    } finally {
      setIsGenerating(false);
      setGenerationProgress(0);
      setGenerationStatus('');
    }
  };

  // --- Image upload handler ---
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      handleSketchTo3D(base64);
    };
    reader.readAsDataURL(file);
    // Reset input so same file can be re-selected
    e.target.value = '';
  };

  // --- Build Three.js geometry from a CADObject ---
  const buildMesh = (obj: CADObject): THREE.Mesh => {
    let geometry: THREE.BufferGeometry;
    if (obj.type === 'customMesh' && obj.customGeometry) {
      geometry = obj.customGeometry.clone();
    } else {
      switch (obj.type) {
        case 'sphere':
          geometry = new THREE.SphereGeometry(obj.parameters.radius || 0.5, 32, 32);
          break;
        case 'cylinder':
          geometry = new THREE.CylinderGeometry(
            obj.parameters.radiusTop || 0.5,
            obj.parameters.radiusBottom || 0.5,
            obj.parameters.height || 1,
            32
          );
          break;
        case 'cone':
          geometry = new THREE.ConeGeometry(obj.parameters.radius || 0.5, obj.parameters.height || 1, 32);
          break;
        case 'torus':
          geometry = new THREE.TorusGeometry(obj.parameters.radius || 1, obj.parameters.tube || 0.4, 16, 100);
          break;
        default: // box
          geometry = new THREE.BoxGeometry(
            obj.parameters.width || 1,
            obj.parameters.height || 1,
            obj.parameters.depth || 1
          );
      }
    }
    const material = new THREE.MeshStandardMaterial({ color: obj.color });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...obj.position);
    mesh.rotation.set(...obj.rotation);
    mesh.scale.set(...obj.scale);
    mesh.name = obj.name;
    return mesh;
  };

  // --- CSG Operations ---
  const performCSG = (operation: 'union' | 'subtract' | 'intersect', targetId: string, toolId: string) => {
    const targetObj = objects.find(o => o.id === targetId);
    const toolObj = objects.find(o => o.id === toolId);
    if (!targetObj || !toolObj) return;

    try {
      const targetMesh = buildMesh(targetObj);
      const toolMesh = buildMesh(toolObj);

      targetMesh.updateMatrixWorld(true);
      toolMesh.updateMatrixWorld(true);

      const targetBrush = new Brush(targetMesh.geometry, targetMesh.material);
      targetBrush.matrix.copy(targetMesh.matrixWorld);
      targetBrush.matrixAutoUpdate = false;

      const toolBrush = new Brush(toolMesh.geometry, toolMesh.material);
      toolBrush.matrix.copy(toolMesh.matrixWorld);
      toolBrush.matrixAutoUpdate = false;

      const evaluator = new Evaluator();
      let result;
      if (operation === 'union') result = evaluator.evaluate(targetBrush, toolBrush, ADDITION);
      else if (operation === 'subtract') result = evaluator.evaluate(targetBrush, toolBrush, SUBTRACTION);
      else result = evaluator.evaluate(targetBrush, toolBrush, INTERSECTION);

      if (!result) throw new Error("CSG evaluation returned null");

      // Extract geometry from result
      result.geometry.computeVertexNormals();

      // Create the new object
      const newObj: CADObject = {
        id: `obj-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        type: 'customMesh',
        name: `${targetObj.name} ${operation} ${toolObj.name}`,
        position: [0, 0, 0], // BVH-CSG evaluator places the geometry at world origin [0,0,0] coordinates corresponding to the true matrix bounds
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
        color: targetObj.color, // Carry over the base object color
        visible: true,
        locked: false,
        parameters: {},
        customGeometry: result.geometry
      };

      // Remove the old objects and add the new one
      const newObjects = objects.filter(o => o.id !== targetId && o.id !== toolId);
      newObjects.push(newObj);
      
      setObjects(newObjects);
      addToHistory(newObjects);
      setSelectedIds([newObj.id]);
      setCsgToolId('');
      toast.success(`Boolean ${operation} successful`);
    } catch (e: any) {
      console.error('CSG Error:', e);
      toast.error('Failed to perform boolean operation');
    }
  };

  // --- Export scene ---
  const exportScene = (format: 'json' | 'obj' | 'stl') => {
    if (format === 'json') {
      const data = JSON.stringify(objects, null, 2);
      const blob = new Blob([data], { type: 'application/json' });
      downloadBlob(blob, 'cad-scene.json');
      toast.success('Scene exported as JSON');
      return;
    }

    // Build a Three.js scene from our objects
    const scene = new THREE.Scene();
    objects.forEach(obj => {
      if (obj.visible) scene.add(buildMesh(obj));
    });

    if (format === 'obj') {
      // Manual OBJ export
      let objStr = '# AI CAD Studio OBJ Export\n';
      let vertexOffset = 0;
      scene.traverse(child => {
        if (child instanceof THREE.Mesh) {
          child.updateMatrixWorld(true);
          const geo = child.geometry.clone();
          geo.applyMatrix4(child.matrixWorld);
          const positions = geo.getAttribute('position');
          const index = geo.getIndex();
          objStr += `o ${child.name || 'Object'}\n`;
          for (let i = 0; i < positions.count; i++) {
            objStr += `v ${positions.getX(i).toFixed(6)} ${positions.getY(i).toFixed(6)} ${positions.getZ(i).toFixed(6)}\n`;
          }
          if (index) {
            for (let i = 0; i < index.count; i += 3) {
              objStr += `f ${index.getX(i) + 1 + vertexOffset} ${index.getX(i+1) + 1 + vertexOffset} ${index.getX(i+2) + 1 + vertexOffset}\n`;
            }
          } else {
            for (let i = 0; i < positions.count; i += 3) {
              objStr += `f ${i + 1 + vertexOffset} ${i + 2 + vertexOffset} ${i + 3 + vertexOffset}\n`;
            }
          }
          vertexOffset += positions.count;
          geo.dispose();
        }
      });
      const blob = new Blob([objStr], { type: 'text/plain' });
      downloadBlob(blob, 'cad-scene.obj');
      toast.success('Scene exported as OBJ');
    } else if (format === 'stl') {
      // Manual binary STL export
      let totalTriangles = 0;
      const meshes: { geo: THREE.BufferGeometry }[] = [];
      scene.traverse(child => {
        if (child instanceof THREE.Mesh) {
          child.updateMatrixWorld(true);
          const geo = child.geometry.clone();
          geo.applyMatrix4(child.matrixWorld);
          const idx = geo.getIndex();
          totalTriangles += idx ? idx.count / 3 : geo.getAttribute('position').count / 3;
          meshes.push({ geo });
        }
      });
      const bufferLength = 80 + 4 + totalTriangles * 50;
      const buffer = new ArrayBuffer(bufferLength);
      const view = new DataView(buffer);
      // Header (80 bytes)
      for (let i = 0; i < 80; i++) view.setUint8(i, 0);
      view.setUint32(80, totalTriangles, true);
      let offset = 84;
      meshes.forEach(({ geo }) => {
        const positions = geo.getAttribute('position');
        const index = geo.getIndex();
        const triCount = index ? index.count / 3 : positions.count / 3;
        for (let t = 0; t < triCount; t++) {
          const i0 = index ? index.getX(t * 3) : t * 3;
          const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
          const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
          const vA = new THREE.Vector3(positions.getX(i0), positions.getY(i0), positions.getZ(i0));
          const vB = new THREE.Vector3(positions.getX(i1), positions.getY(i1), positions.getZ(i1));
          const vC = new THREE.Vector3(positions.getX(i2), positions.getY(i2), positions.getZ(i2));
          const normal = new THREE.Vector3().crossVectors(
            new THREE.Vector3().subVectors(vB, vA),
            new THREE.Vector3().subVectors(vC, vA)
          ).normalize();
          // Normal
          view.setFloat32(offset, normal.x, true); offset += 4;
          view.setFloat32(offset, normal.y, true); offset += 4;
          view.setFloat32(offset, normal.z, true); offset += 4;
          // Vertices
          [vA, vB, vC].forEach(v => {
            view.setFloat32(offset, v.x, true); offset += 4;
            view.setFloat32(offset, v.y, true); offset += 4;
            view.setFloat32(offset, v.z, true); offset += 4;
          });
          // Attribute byte count
          view.setUint16(offset, 0, true); offset += 2;
        }
        geo.dispose();
      });
      const blob = new Blob([buffer], { type: 'application/octet-stream' });
      downloadBlob(blob, 'cad-scene.stl');
      toast.success('Scene exported as STL');
    }
  };

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  // --- AI Chat Copilot ---
  const handleChatSend = async () => {
    const msg = chatInput.trim();
    if (!msg || chatLoading) return;
    if (!apiKey.trim()) {
      toast.error('Set your Gemini API key first (AI Tools panel → Generate)');
      return;
    }

    setChatMessages(prev => [...prev, { role: 'user', text: msg }]);
    setChatInput('');
    setChatLoading(true);

    try {
      const genAI = new GoogleGenerativeAI(apiKey);

      // Build scene context
      const sceneDescription = objects.map(o => ({
        id: o.id, type: o.type, name: o.name,
        position: o.position, rotation: o.rotation, scale: o.scale,
        color: o.color, parameters: o.parameters,
      }));
      const selectedInfo = selectedObject
        ? `The currently selected object is: ${JSON.stringify({
            id: selectedObject.id, type: selectedObject.type, name: selectedObject.name,
            position: selectedObject.position, rotation: selectedObject.rotation,
            scale: selectedObject.scale, color: selectedObject.color,
            parameters: selectedObject.parameters,
          })}`
        : 'No object is currently selected.';

      const chatSystemPrompt = `You are an AI assistant embedded in a 3D CAD editor.
The user can ask you to modify the scene: add objects, change sizes, colors, positions, delete objects, etc.

Current scene objects:
${JSON.stringify(sceneDescription, null, 2)}

${selectedInfo}

Available primitive types: box, sphere, cylinder, cone, torus.
Parameter schemas:
- box: { width, height, depth }
- sphere: { radius }
- cylinder: { radiusTop, radiusBottom, height }
- cone: { radius, height }
- torus: { radius, tube }

You MUST respond with a JSON object with these fields:
{
  "reply": "A short friendly message to the user",
  "actions": [
    { "type": "add", "object": { type, name, position, rotation, scale, color, parameters } },
    { "type": "update", "id": "<existing object id>", "changes": { ...partial fields... } },
    { "type": "delete", "id": "<existing object id>" }
  ]
}

Rules:
- Respond with ONLY the raw JSON. No markdown, no fences.
- "actions" can be empty [] if the user is just asking a question.
- For updates, only include changed fields in "changes".
- Position Y=0 is ground. Positive Y is up.
- Use realistic relative dimensions.
- Be helpful, creative, and concise in "reply".`;

      const fullPrompt = `${chatSystemPrompt}\n\nUser says: ${msg}`;

      // Try models with fallback
      let responseText = '';
      for (const modelName of GEMINI_MODELS) {
        try {
          const model = genAI.getGenerativeModel({ model: modelName });
          const result = await model.generateContent(fullPrompt);
          responseText = result.response.text().trim();
          break;
        } catch (err: any) {
          const is429 = err?.message?.includes('429') || err?.status === 429;
          if (is429 && modelName !== GEMINI_MODELS[GEMINI_MODELS.length - 1]) continue;
          throw err;
        }
      }

      // Parse response
      const cleaned = responseText.replace(/^```[\w]*\n?/, '').replace(/\n?```$/, '').trim();
      const parsed = JSON.parse(cleaned);
      const reply = parsed.reply || 'Done!';
      const actions = parsed.actions || [];

      // Execute actions
      let currentObjects = [...objects];
      for (const action of actions) {
        if (action.type === 'add' && action.object) {
          const newObj: CADObject = {
            id: `obj-${Date.now()}-${Math.random().toString(36).slice(2)}`,
            type: action.object.type || 'box',
            name: action.object.name || 'AI Object',
            position: action.object.position || [0, 0, 0],
            rotation: action.object.rotation || [0, 0, 0],
            scale: action.object.scale || [1, 1, 1],
            color: action.object.color || '#888888',
            visible: true,
            locked: false,
            parameters: action.object.parameters || {},
            aiPrompt: msg,
          };
          currentObjects = [...currentObjects, newObj];
        } else if (action.type === 'update' && action.id) {
          currentObjects = currentObjects.map(o =>
            o.id === action.id ? { ...o, ...action.changes } : o
          );
        } else if (action.type === 'delete' && action.id) {
          currentObjects = currentObjects.filter(o => o.id !== action.id);
          setSelectedIds(prev => prev.filter(sId => sId !== action.id));
        }
      }

      setObjects(currentObjects);
      addToHistory(currentObjects);
      setChatMessages(prev => [...prev, { role: 'ai', text: reply }]);
      if (actions.length > 0) {
        toast.success(`✨ ${actions.length} action(s) applied`);
      }
    } catch (error: any) {
      console.error('Chat error:', error);
      setChatMessages(prev => [...prev, { role: 'ai', text: '❌ ' + (error?.message || 'Something went wrong. Try again.') }]);
    } finally {
      setChatLoading(false);
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore shortcuts if user is typing in an input/textarea (like the AI chat)
      const tagName = document.activeElement?.tagName;
      if (tagName === 'INPUT' || tagName === 'TEXTAREA') return;

      if (e.ctrlKey || e.metaKey) {
        switch (e.key) {
          case 'z':
            e.preventDefault();
            if (e.shiftKey) redo();
            else undo();
            break;
          case 'y':
            e.preventDefault();
            redo();
            break;
          case 'a':
            e.preventDefault();
            setSelectedIds(objects.map(o => o.id));
            break;
          case 'd':
            e.preventDefault();
            if (selectedIds.length > 0) duplicateObjects(selectedIds);
            break;
          case 's':
            e.preventDefault();
            exportScene('json');
            break;
        }
      } else if (e.key === 'Delete' && selectedIds.length > 0) {
        deleteObjects(selectedIds);
      } else if (e.key === 'q' || e.key === 'Q') {
        setTransformMode(null);
      } else if (e.key === 'w' || e.key === 'W') {
        if (!e.ctrlKey && !e.metaKey) setTransformMode('translate');
      } else if (e.key === 'e' || e.key === 'E') {
        setTransformMode('rotate');
      } else if (e.key === 'r' || e.key === 'R') {
        setTransformMode('scale');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIds, historyIndex, history]);

  return (
    <TooltipProvider>
      <div className="flex h-screen w-full bg-background overflow-hidden">
        {/* Left Sidebar - Tools */}
        <div className="w-16 bg-card border-r border-border flex flex-col items-center py-4 gap-2 shrink-0">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button 
                variant={activeTab === '3d-view' ? 'default' : 'ghost'} 
                size="icon"
                onClick={() => setActiveTab('3d-view')}
              >
                <BoxIcon className="w-5 h-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">3D View</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button 
                variant={activeTab === 'primitives' ? 'default' : 'ghost'} 
                size="icon"
                onClick={() => setActiveTab('primitives')}
              >
                <Shapes className="w-5 h-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Primitives</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button 
                variant={activeTab === 'ai-tools' ? 'default' : 'ghost'} 
                size="icon"
                onClick={() => setActiveTab('ai-tools')}
              >
                <Wand2 className="w-5 h-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">AI Tools</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button 
                variant={activeTab === 'sketch' ? 'default' : 'ghost'} 
                size="icon"
                onClick={() => setShowSketchDialog(true)}
              >
                <PenTool className="w-5 h-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">2D Sketch</TooltipContent>
          </Tooltip>

          <Separator className="my-2" />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" onClick={undo} disabled={historyIndex <= 0}>
                <Undo className="w-5 h-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Undo (Ctrl+Z)</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" onClick={redo} disabled={historyIndex >= history.length - 1}>
                <Redo className="w-5 h-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Redo (Ctrl+Y)</TooltipContent>
          </Tooltip>

          <Separator className="my-2" />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button 
                variant={gridVisible ? 'default' : 'ghost'} 
                size="icon"
                onClick={() => setGridVisible(!gridVisible)}
              >
                <Grid3X3 className="w-5 h-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Toggle Grid</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button 
                variant={snapEnabled ? 'default' : 'ghost'} 
                size="icon"
                onClick={() => setSnapEnabled(!snapEnabled)}
              >
                <MagnetIcon className="w-5 h-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Snap to Grid</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button 
                variant={interactionMode === 'measure' ? 'default' : 'ghost'} 
                size="icon"
                onClick={() => {
                  setInteractionMode(interactionMode === 'measure' ? 'select' : 'measure');
                  if (interactionMode !== 'measure') setMeasurePoints([]);
                }}
              >
                <Ruler className="w-5 h-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Measure Distance</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button 
                variant={renderMode === 'wireframe' ? 'default' : 'ghost'} 
                size="icon"
                onClick={() => setRenderMode(renderMode === 'wireframe' ? 'solid' : 'wireframe')}
              >
                <Eye className="w-5 h-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Wireframe Mode</TooltipContent>
          </Tooltip>
        </div>

        {/* Left Panel - Properties/Primitives */}
        <div className="w-72 bg-card border-r border-border flex flex-col shrink-0">
          <div className="p-4 border-b border-border">
            <h2 className="font-semibold text-lg">
              {activeTab === 'primitives' && 'Primitives'}
              {activeTab === 'ai-tools' && 'AI Generation'}
              {activeTab === '3d-view' && 'Scene Objects'}
            </h2>
          </div>

          <ScrollArea className="flex-1">
            {activeTab === 'primitives' && (
              <div className="p-4 grid grid-cols-2 gap-2">
                <Button variant="outline" className="flex flex-col gap-1 h-20" onClick={() => addPrimitive('box')}>
                  <BoxIcon className="w-6 h-6" />
                  <span className="text-xs">Box</span>
                </Button>
                <Button variant="outline" className="flex flex-col gap-1 h-20" onClick={() => addPrimitive('sphere')}>
                  <Circle className="w-6 h-6" />
                  <span className="text-xs">Sphere</span>
                </Button>
                <Button variant="outline" className="flex flex-col gap-1 h-20" onClick={() => addPrimitive('cylinder')}>
                  <CylinderIcon className="w-6 h-6" />
                  <span className="text-xs">Cylinder</span>
                </Button>
                <Button variant="outline" className="flex flex-col gap-1 h-20" onClick={() => addPrimitive('cone')}>
                  <ConeIcon className="w-6 h-6" />
                  <span className="text-xs">Cone</span>
                </Button>
                <Button variant="outline" className="flex flex-col gap-1 h-20" onClick={() => addPrimitive('torus')}>
                  <TorusIcon className="w-6 h-6" />
                  <span className="text-xs">Torus</span>
                </Button>
              </div>
            )}

            {activeTab === 'ai-tools' && (
              <div className="p-4 space-y-4">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm">Text to 3D</CardTitle>
                    <CardDescription className="text-xs">
                      Generate 3D models from text descriptions
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button className="w-full" onClick={() => setShowAIGenerator(true)}>
                      <Wand2 className="w-4 h-4 mr-2" />
                      Generate
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm">Image to 3D</CardTitle>
                    <CardDescription className="text-xs">
                      Convert 2D images to 3D models
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageUpload}
                    />
                    <Button variant="outline" className="w-full" onClick={() => imageInputRef.current?.click()}>
                      <ImageIcon className="w-4 h-4 mr-2" />
                      Upload Image
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm">Sketch to 3D</CardTitle>
                    <CardDescription className="text-xs">
                      Draw 2D sketches and convert to 3D
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button variant="outline" className="w-full" onClick={() => setShowSketchDialog(true)}>
                      <PenTool className="w-4 h-4 mr-2" />
                      Open Sketcher
                    </Button>
                  </CardContent>
                </Card>

                <Separator />

                <div className="space-y-2">
                  <Label className="text-xs">Design Mode</Label>
                  <Select value={activeDesignMode} onValueChange={(v: any) => setActiveDesignMode(v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="architecture">
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4" />
                          Architecture
                        </div>
                      </SelectItem>
                      <SelectItem value="mechanical">
                        <div className="flex items-center gap-2">
                          <Cpu className="w-4 h-4" />
                          Mechanical
                        </div>
                      </SelectItem>
                      <SelectItem value="civil">
                        <div className="flex items-center gap-2">
                          <Factory className="w-4 h-4" />
                          Civil/Infrastructure
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {activeTab === '3d-view' && (
              <div className="p-4 space-y-2">
                {objects.length === 0 ? (
                  <div className="text-center text-muted-foreground py-8">
                    <BoxIcon className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No objects in scene</p>
                    <p className="text-xs">Add primitives or use AI generation</p>
                  </div>
                ) : (
                  objects.map((obj) => (
                    <div
                      key={obj.id}
                      className={cn(
                        "flex items-center gap-2 p-2 rounded-lg cursor-pointer transition-colors",
                        selectedIds.includes(obj.id) ? "bg-primary/20" : "hover:bg-muted"
                      )}
                      onClick={(e) => handleSelectObject(obj.id, e.shiftKey)}
                    >
                      {obj.type === 'box' && <BoxIcon className="w-4 h-4" />}
                      {obj.type === 'sphere' && <Circle className="w-4 h-4" />}
                      {obj.type === 'cylinder' && <CylinderIcon className="w-4 h-4" />}
                      {obj.type === 'cone' && <ConeIcon className="w-4 h-4" />}
                      {obj.type === 'torus' && <TorusIcon className="w-4 h-4" />}
                      {obj.type === 'ai-generated' && <Wand2 className="w-4 h-4" />}
                      {obj.type === 'extrusion' && <PenTool className="w-4 h-4" />}
                      
                      <span className="flex-1 text-sm truncate">{obj.name}</span>
                      
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="w-6 h-6"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateObject(obj.id, { visible: !obj.visible });
                          }}
                        >
                          {obj.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="w-6 h-6"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteObjects([obj.id]);
                          }}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </ScrollArea>
        </div>

        {/* Main Viewport */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Toolbar */}
          <div className="h-12 bg-card border-b border-border flex items-center px-4 gap-2">
            <div className="flex items-center gap-1">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className={cn("w-8 h-8", transformMode === null && "bg-primary/20 ring-1 ring-primary")} onClick={() => setTransformMode(null)}>
                    <MousePointer2 className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Select (Q)</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className={cn("w-8 h-8", transformMode === 'translate' && "bg-primary/20 ring-1 ring-primary")} onClick={() => setTransformMode(prev => prev === 'translate' ? null : 'translate')}>
                    <Move className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Move (W)</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className={cn("w-8 h-8", transformMode === 'rotate' && "bg-primary/20 ring-1 ring-primary")} onClick={() => setTransformMode(prev => prev === 'rotate' ? null : 'rotate')}>
                    <RotateCw className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Rotate (E)</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className={cn("w-8 h-8", transformMode === 'scale' && "bg-primary/20 ring-1 ring-primary")} onClick={() => setTransformMode(prev => prev === 'scale' ? null : 'scale')}>
                    <Maximize className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Scale (R)</TooltipContent>
              </Tooltip>
            </div>

            <Separator orientation="vertical" className="h-6 mx-2" />

            <div className="flex items-center gap-1">
              <Select value={viewMode} onValueChange={(v: any) => setViewMode(v)}>
                <SelectTrigger className="w-32 h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="perspective">Perspective</SelectItem>
                  <SelectItem value="orthographic">Orthographic</SelectItem>
                </SelectContent>
              </Select>

              <Select value={renderMode} onValueChange={(v: any) => setRenderMode(v)}>
                <SelectTrigger className="w-28 h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="solid">Solid</SelectItem>
                  <SelectItem value="wireframe">Wireframe</SelectItem>
                  <SelectItem value="shaded">Shaded</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Separator orientation="vertical" className="h-6 mx-2" />

            <div className="flex items-center gap-1">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="w-8 h-8" onClick={() => exportScene('json')}>
                    <Save className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Save Scene (Ctrl+S)</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="w-8 h-8" onClick={() => exportScene('obj')}>
                    <Download className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Export OBJ</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="w-8 h-8" onClick={() => exportScene('stl')}>
                    <Download className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Export STL</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="w-8 h-8" onClick={() => toast.info('Share coming soon!')}>
                    <Share2 className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Share</TooltipContent>
              </Tooltip>
            </div>

            <div className="flex-1" />

            <Badge variant="secondary" className="text-xs">
              {objects.length} objects
            </Badge>
          </div>

          {/* 3D Canvas */}
          <div className="flex-1 relative">
            <Canvas
              camera={{ position: [10, 10, 10], fov: viewMode === 'perspective' ? 50 : 1 }}
              orthographic={viewMode === 'orthographic'}
              shadows={{ type: THREE.PCFShadowMap }}
            >
              <Scene3D
                objects={objects}
                selectedIds={selectedIds}
                onSelectObject={handleSelectObject}
                gridVisible={gridVisible}
                gridSize={gridSize}
                renderMode={renderMode}
                transformMode={transformMode}
                snapEnabled={snapEnabled}
                interactionMode={interactionMode}
                measurePoints={measurePoints}
                onMeasureClick={handleMeasureClick}
                onObjectTransform={(id, updates) => updateObject(id, updates)}
              />
            </Canvas>

            {/* Overlay Info */}
            <div className="absolute bottom-4 left-4 bg-card/90 backdrop-blur p-2 rounded-lg text-xs space-y-1">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs">{activeDesignMode}</Badge>
                <span className="text-muted-foreground">Mode</span>
              </div>
              <div className="text-muted-foreground">
                {viewMode === 'perspective' ? 'Perspective' : 'Orthographic'} View
              </div>
              <div className="text-muted-foreground">
                Grid: {gridVisible ? 'On' : 'Off'} ({gridSize}m)
              </div>
            </div>

            {/* AI Chat Copilot Toggle */}
            <Button
              onClick={() => setChatOpen(!chatOpen)}
              className={cn(
                "absolute bottom-4 right-4 rounded-full w-12 h-12 shadow-lg",
                chatOpen ? "bg-red-500 hover:bg-red-600" : "bg-purple-600 hover:bg-purple-700"
              )}
              size="icon"
            >
              {chatOpen ? <X className="w-5 h-5 text-white" /> : <MessageCircle className="w-5 h-5 text-white" />}
            </Button>

            {/* AI Chat Panel */}
            {chatOpen && (
              <div className="absolute bottom-20 right-4 w-96 h-[400px] z-50 bg-card border border-border rounded-xl shadow-2xl flex flex-col overflow-hidden">
                {/* Header */}
                <div className="px-4 py-3 shrink-0 border-b border-border bg-gradient-to-r from-purple-600/10 to-blue-600/10 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-purple-500" />
                  <span className="font-semibold text-sm">AI Scene Copilot</span>
                  <span className="text-xs text-muted-foreground ml-auto">{objects.length} objects</span>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-3 flex flex-col min-h-0 relative bg-background/50">
                  {chatMessages.length === 0 && (
                    <div className="text-center text-muted-foreground py-6">
                      <Sparkles className="w-8 h-8 mx-auto mb-2 text-primary/40" />
                      <p className="text-xs">Ask me to modify your scene!</p>
                      <p className="text-xs mt-1 text-primary/60">"Add a red sphere on top of the box"</p>
                      <p className="text-xs text-primary/60">"Make it twice as big"</p>
                      <p className="text-xs text-primary/60">"Change color to blue"</p>
                    </div>
                  )}
                  {chatMessages.map((m, i) => (
                    <div key={i} className={cn("mb-2 flex w-full shrink-0", m.role === 'user' ? 'justify-end' : 'justify-start')}>
                      <div className={cn(
                        "px-3 py-2 rounded-xl text-sm max-w-[85%] shadow-sm",
                        m.role === 'user'
                          ? 'bg-purple-600 text-white rounded-br-sm'
                          : 'bg-card border border-border text-foreground rounded-bl-sm'
                      )}>
                        {m.text}
                      </div>
                    </div>
                  ))}
                  {chatLoading && (
                    <div className="flex justify-start mb-2 shrink-0">
                      <div className="bg-card border border-border px-3 py-2 rounded-xl rounded-bl-sm text-sm shadow-sm">
                        <div className="flex gap-1">
                          <span className="w-2 h-2 bg-purple-500/50 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                          <span className="w-2 h-2 bg-purple-500/50 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                          <span className="w-2 h-2 bg-purple-500/50 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} className="shrink-0 h-1" />
                </div>

                {/* Input */}
                <div className="px-3 py-2 shrink-0 bg-card border-t border-border flex gap-2">
                  <Input
                    placeholder={selectedObject ? `Modify ${selectedObject.name}...` : 'Ask AI to modify the scene...'}
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleChatSend(); } }}
                    disabled={chatLoading}
                    className="flex-1 text-sm h-9 shadow-sm"
                  />
                  <Button
                    size="icon"
                    className="w-9 h-9 bg-purple-600 hover:bg-purple-700 shadow-sm shrink-0"
                    onClick={handleChatSend}
                    disabled={chatLoading || !chatInput.trim()}
                  >
                    <SendHorizontal className="w-4 h-4 text-white" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Sidebar - Properties */}
        {selectedObjects.length > 1 ? (
          <div className="w-72 bg-card border-l border-border flex flex-col shrink-0">
            <div className="p-4 border-b border-border">
              <h2 className="font-semibold">Properties</h2>
              <p className="text-sm text-muted-foreground">Multiple Objects ({selectedObjects.length})</p>
            </div>
            
            <ScrollArea className="flex-1 p-4 space-y-4">
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex gap-2 p-3 bg-muted rounded-lg items-center">
                    <BoxIcon className="w-8 h-8 opacity-50 text-primary" />
                    <div className="text-xs text-muted-foreground overflow-hidden max-h-32">
                      {selectedObjects.map(o => o.name).join(', ')}
                    </div>
                  </div>
                </div>

                <Separator />
                
                {/* Actions */}
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Bulk Actions</Label>
                  <div className="grid grid-cols-1 gap-2">
                    <Button variant="default" size="sm" onClick={handleGroupObjects}>
                      Group Objects
                    </Button>
                    <div className="grid grid-cols-2 gap-2 mt-2">
                      <Button variant="outline" size="sm" onClick={() => duplicateObjects(selectedIds)}>
                        <Copy className="w-4 h-4 mr-1" />
                        Duplicate
                      </Button>
                      <Button variant="destructive" size="sm" onClick={() => deleteObjects(selectedIds)}>
                        <Trash2 className="w-4 h-4 mr-1" />
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </ScrollArea>
          </div>
        ) : selectedObject ? (
          <div className="w-72 bg-card border-l border-border flex flex-col shrink-0">
            <div className="p-4 border-b border-border">
              <h2 className="font-semibold">Properties</h2>
              <p className="text-sm text-muted-foreground">{selectedObject.name}</p>
            </div>

            <ScrollArea className="flex-1 p-4 space-y-4">
              {/* Transform */}
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Transform</Label>
                
                <div className="space-y-1">
                  <Label className="text-xs">Position</Label>
                  <div className="grid grid-cols-3 gap-1">
                    {['X', 'Y', 'Z'].map((axis, i) => (
                      <div key={axis} className="flex items-center gap-1">
                        <span className="text-xs w-3">{axis}</span>
                        <Input
                          type="number"
                          value={selectedObject.position[i].toFixed(2)}
                          onChange={(e) => {
                            const newPos = [...selectedObject.position] as [number, number, number];
                            newPos[i] = parseFloat(e.target.value) || 0;
                            updateObject(selectedObject.id, { position: newPos });
                          }}
                          className="h-7 text-xs"
                          step={0.1}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Rotation</Label>
                  <div className="grid grid-cols-3 gap-1">
                    {['X', 'Y', 'Z'].map((axis, i) => (
                      <div key={axis} className="flex items-center gap-1">
                        <span className="text-xs w-3">{axis}</span>
                        <Input
                          type="number"
                          value={(selectedObject.rotation[i] * 180 / Math.PI).toFixed(0)}
                          onChange={(e) => {
                            const newRot = [...selectedObject.rotation] as [number, number, number];
                            newRot[i] = (parseFloat(e.target.value) || 0) * Math.PI / 180;
                            updateObject(selectedObject.id, { rotation: newRot });
                          }}
                          className="h-7 text-xs"
                          step={5}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Scale</Label>
                  <div className="grid grid-cols-3 gap-1">
                    {['X', 'Y', 'Z'].map((axis, i) => (
                      <div key={axis} className="flex items-center gap-1">
                        <span className="text-xs w-3">{axis}</span>
                        <Input
                          type="number"
                          value={selectedObject.scale[i].toFixed(2)}
                          onChange={(e) => {
                            const newScale = [...selectedObject.scale] as [number, number, number];
                            newScale[i] = parseFloat(e.target.value) || 1;
                            updateObject(selectedObject.id, { scale: newScale });
                          }}
                          className="h-7 text-xs"
                          step={0.1}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <Separator />

              {/* Parameters */}
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Parameters</Label>
                
                {selectedObject.type === 'box' && (
                  <>
                    <div className="space-y-1">
                      <Label className="text-xs">Width</Label>
                      <Slider
                        value={[selectedObject.parameters.width || 2]}
                        onValueChange={([v]) => updateObject(selectedObject.id, { 
                          parameters: { ...selectedObject.parameters, width: v }
                        })}
                        min={0.1}
                        max={10}
                        step={0.1}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Height</Label>
                      <Slider
                        value={[selectedObject.parameters.height || 2]}
                        onValueChange={([v]) => updateObject(selectedObject.id, { 
                          parameters: { ...selectedObject.parameters, height: v }
                        })}
                        min={0.1}
                        max={10}
                        step={0.1}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Depth</Label>
                      <Slider
                        value={[selectedObject.parameters.depth || 2]}
                        onValueChange={([v]) => updateObject(selectedObject.id, { 
                          parameters: { ...selectedObject.parameters, depth: v }
                        })}
                        min={0.1}
                        max={10}
                        step={0.1}
                      />
                    </div>
                  </>
                )}

                {selectedObject.type === 'sphere' && (
                  <div className="space-y-1">
                    <Label className="text-xs">Radius</Label>
                    <Slider
                      value={[selectedObject.parameters.radius || 1]}
                      onValueChange={([v]) => updateObject(selectedObject.id, { 
                        parameters: { ...selectedObject.parameters, radius: v }
                      })}
                      min={0.1}
                      max={5}
                      step={0.1}
                    />
                  </div>
                )}

                {selectedObject.type === 'cylinder' && (
                  <>
                    <div className="space-y-1">
                      <Label className="text-xs">Top Radius</Label>
                      <Slider
                        value={[selectedObject.parameters.radiusTop || 0.5]}
                        onValueChange={([v]) => updateObject(selectedObject.id, { 
                          parameters: { ...selectedObject.parameters, radiusTop: v }
                        })}
                        min={0.1}
                        max={5}
                        step={0.1}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Bottom Radius</Label>
                      <Slider
                        value={[selectedObject.parameters.radiusBottom || 0.5]}
                        onValueChange={([v]) => updateObject(selectedObject.id, { 
                          parameters: { ...selectedObject.parameters, radiusBottom: v }
                        })}
                        min={0.1}
                        max={5}
                        step={0.1}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Height</Label>
                      <Slider
                        value={[selectedObject.parameters.height || 2]}
                        onValueChange={([v]) => updateObject(selectedObject.id, { 
                          parameters: { ...selectedObject.parameters, height: v }
                        })}
                        min={0.1}
                        max={10}
                        step={0.1}
                      />
                    </div>
                  </>
                )}

                {selectedObject.type === 'cone' && (
                  <>
                    <div className="space-y-1">
                      <Label className="text-xs">Radius</Label>
                      <Slider
                        value={[selectedObject.parameters.radius || 0.5]}
                        onValueChange={([v]) => updateObject(selectedObject.id, { 
                          parameters: { ...selectedObject.parameters, radius: v }
                        })}
                        min={0.1}
                        max={5}
                        step={0.1}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Height</Label>
                      <Slider
                        value={[selectedObject.parameters.height || 2]}
                        onValueChange={([v]) => updateObject(selectedObject.id, { 
                          parameters: { ...selectedObject.parameters, height: v }
                        })}
                        min={0.1}
                        max={10}
                        step={0.1}
                      />
                    </div>
                  </>
                )}

                {selectedObject.type === 'torus' && (
                  <>
                    <div className="space-y-1">
                      <Label className="text-xs">Radius</Label>
                      <Slider
                        value={[selectedObject.parameters.radius || 1]}
                        onValueChange={([v]) => updateObject(selectedObject.id, { 
                          parameters: { ...selectedObject.parameters, radius: v }
                        })}
                        min={0.1}
                        max={5}
                        step={0.1}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Tube</Label>
                      <Slider
                        value={[selectedObject.parameters.tube || 0.4]}
                        onValueChange={([v]) => updateObject(selectedObject.id, { 
                          parameters: { ...selectedObject.parameters, tube: v }
                        })}
                        min={0.05}
                        max={2}
                        step={0.05}
                      />
                    </div>
                  </>
                )}

                {selectedObject.type === 'ai-generated' && selectedObject.aiPrompt && (
                  <div className="space-y-1">
                    <Label className="text-xs">AI Prompt</Label>
                    <p className="text-xs text-muted-foreground bg-muted p-2 rounded">
                      {selectedObject.aiPrompt}
                    </p>
                  </div>
                )}
              </div>

              <Separator />

              {/* Appearance */}
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Appearance</Label>
                <div className="space-y-1">
                  <Label className="text-xs">Color</Label>
                  <div className="flex gap-2">
                    <Input
                      type="color"
                      value={selectedObject.color}
                      onChange={(e) => updateObject(selectedObject.id, { color: e.target.value })}
                      className="w-12 h-8 p-1"
                    />
                    <Input
                      type="text"
                      value={selectedObject.color}
                      onChange={(e) => updateObject(selectedObject.id, { color: e.target.value })}
                      className="flex-1 h-8 text-xs"
                    />
                  </div>
                </div>
              </div>

              <Separator />

              {/* Boolean Operations (CSG) */}
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Boolean Tools (CSG)</Label>
                <div className="space-y-1 mt-1">
                  <Label className="text-[10px] text-muted-foreground uppercase tracking-wider">Target: {selectedObject.name}</Label>
                  <Select value={csgToolId} onValueChange={setCsgToolId}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Select tool object..." />
                    </SelectTrigger>
                    <SelectContent>
                      {objects.filter(o => o.id !== selectedObject.id).map(o => (
                        <SelectItem key={o.id} value={o.id} className="text-xs">{o.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <Button variant="outline" size="sm" className="h-7 text-[10px] px-1" disabled={!csgToolId} onClick={() => performCSG('subtract', selectedObject.id, csgToolId)}>
                    Subtract
                  </Button>
                  <Button variant="outline" size="sm" className="h-7 text-[10px] px-1" disabled={!csgToolId} onClick={() => performCSG('union', selectedObject.id, csgToolId)}>
                    Union
                  </Button>
                  <Button variant="outline" size="sm" className="h-7 text-[10px] px-1" disabled={!csgToolId} onClick={() => performCSG('intersect', selectedObject.id, csgToolId)}>
                    Intersect
                  </Button>
                </div>
              </div>

              <Separator />

              {/* Actions */}
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Actions</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" size="sm" onClick={() => duplicateObjects([selectedObject.id])}>
                    <Copy className="w-4 h-4 mr-1" />
                    Duplicate
                  </Button>
                  <Button variant="destructive" size="sm" onClick={() => deleteObjects([selectedObject.id])}>
                    <Trash2 className="w-4 h-4 mr-1" />
                    Delete
                  </Button>
                  {selectedObject.type === 'group' && (
                    <Button variant="default" className="col-span-2" size="sm" onClick={handleUngroupObject}>
                      Ungroup
                    </Button>
                  )}
                </div>
              </div>
            </ScrollArea>
          </div>
        ) : null}

        {/* AI Generator Dialog */}
        <Dialog open={showAIGenerator} onOpenChange={setShowAIGenerator}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Wand2 className="w-5 h-5 text-purple-500" />
                AI Text to 3D
              </DialogTitle>
              <DialogDescription>
                {genMode === 'mesh' 
                  ? 'Generate high-quality 3D mesh via Hunyuan3D / Shap-E (free)'
                  : 'Generate precise 3D CAD models using Gemini AI'}
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4">
              {/* Generation Mode Toggle */}
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Generation Mode</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant={genMode === 'precision' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setGenMode('precision')}
                    className={genMode === 'precision' ? 'bg-blue-600 hover:bg-blue-700' : ''}
                    disabled={isGenerating}
                  >
                    <Cpu className="w-4 h-4 mr-1" />
                    AI CAD
                  </Button>
                  <Button
                    variant={genMode === 'mesh' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setGenMode('mesh')}
                    className={genMode === 'mesh' ? 'bg-purple-600 hover:bg-purple-700' : ''}
                    disabled={isGenerating}
                  >
                    <Sparkles className="w-4 h-4 mr-1" />
                    AI Mesh
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  {genMode === 'precision'
                    ? '🎯 Gemini generates precise CAD code • Gears, houses, mechanical parts • ~5-10s'
                    : '🔥 Shap-E mesh generation • Organic shapes • ~30-60s'}
                </p>
              </div>

              {/* API Key loaded from .env / localStorage (hidden from UI) */}

              {/* Prompt */}
              <div className="space-y-2">
                <Label>Describe your 3D design</Label>
                <Textarea
                  placeholder={genMode === 'precision'
                    ? 'e.g., A spur gear with 20 teeth module 2, A two-story house with a pitched roof, A hex bolt M10x30...'
                    : genMode === 'mesh'
                    ? 'e.g., A detailed gaming chair, A futuristic spaceship, A cute cat figurine...'
                    : 'e.g., A wooden chair with 4 legs and a curved backrest...'}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  rows={4}
                  disabled={isGenerating}
                />
              </div>

              {isGenerating && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">{generationStatus}</Label>
                    <span className="text-xs text-muted-foreground">{Math.round(generationProgress)}%</span>
                  </div>
                  <Progress value={generationProgress} className="h-2" />
                </div>
              )}

              {genMode === 'mesh' && (
                <div className="bg-muted/60 border border-border p-3 rounded-lg">
                  <p className="text-xs text-muted-foreground">
                    <strong>🚀 AI Mesh:</strong> Generates organic 3D mesh via Shap-E. Good for artistic shapes, figurines, and organic forms.
                  </p>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setShowAIGenerator(false)} disabled={isGenerating}>
                Cancel
              </Button>
              <Button
                onClick={handleAIGenerate}
                disabled={isGenerating || !aiPrompt.trim()}
                className={genMode === 'precision' ? 'bg-blue-600 hover:bg-blue-700 text-white' : 'bg-purple-600 hover:bg-purple-700 text-white'}
              >
                {isGenerating ? (
                  <>
                    <div className="w-4 h-4 mr-2 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    Generating...
                  </>
                ) : (
                  <>
                    {genMode === 'precision' ? <Cpu className="w-4 h-4 mr-2" /> : genMode === 'mesh' ? <Sparkles className="w-4 h-4 mr-2" /> : <Wand2 className="w-4 h-4 mr-2" />}
                    {genMode === 'precision' ? 'Generate AI CAD' : 'Generate AI Mesh'}
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Sketch Dialog */}
        <Dialog open={showSketchDialog} onOpenChange={setShowSketchDialog}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>2D Sketch to 3D</DialogTitle>
              <DialogDescription>
                Draw a 2D sketch and convert it to a 3D extrusion
              </DialogDescription>
            </DialogHeader>
            
            <SketchCanvas onSketchComplete={handleSketchTo3D} />

            <DialogFooter>
              <Button variant="outline" onClick={() => setShowSketchDialog(false)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </TooltipProvider>
  );
}

export default App;
