import {
    AnimationMixer,
    Box3,
    DirectionalLight,
    Group,
    MathUtils,
    PerspectiveCamera,
    PMREMGenerator,
    Scene,
    Sphere,
    Timer,
    Vector3,
    WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import disposeModel from "./dispose-model";
import type { LoadedModel } from "./load-model";
import setWireframe from "./set-wireframe";

type Params = {
    /**
     * The element the picture fills; the stage follows its size.
     */
    host: HTMLElement;
    model: LoadedModel;
    label: string;
};

export type ModelStage = {
    setRotating: (params: { on: boolean }) => void;
    setWireframe: (params: { on: boolean }) => void;
    resetView: () => void;
    dispose: () => void;
};

const FieldOfView = 40;

/**
 * Draws a loaded model in `host`: centred, lit evenly, framed whole
 * whatever its units, turned by dragging, zoomed by scrolling or pinching.
 * A model with a movement plays its first one. The background is left
 * clear, so the page's theme shows through. Throws when the browser has no
 * WebGL. `dispose` stops it and frees the graphics memory.
 */
export default function createModelStage({ host, model, label }: Params): ModelStage {
    const renderer = new WebGLRenderer({ antialias: true, alpha: true });
    const scene = new Scene();
    const camera = new PerspectiveCamera(FieldOfView, 1, 0.01, 100);
    const controls = new OrbitControls(camera, renderer.domElement);
    const environment = new PMREMGenerator(renderer);
    const room = environment.fromScene(new RoomEnvironment(), 0.04);
    const light = new DirectionalLight(0xffffff, 1.2);
    const holder = new Group();
    const timer = new Timer();
    const clip = model.animations[0];
    const mixer = clip ? new AnimationMixer(model.object) : null;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.setAttribute("role", "img");
    renderer.domElement.setAttribute("aria-label", label);
    host.appendChild(renderer.domElement);

    // Every model is scaled to the same size, so one in millimetres and one
    // in metres are lit, framed and zoomed alike.
    const sphere = new Box3().setFromObject(model.object).getBoundingSphere(new Sphere());
    const scale = 1 / (sphere.radius || 1);

    holder.scale.setScalar(scale);
    holder.position.copy(sphere.center).multiplyScalar(-scale);
    holder.add(model.object);
    light.position.set(2, 4, 3);
    scene.environment = room.texture;
    scene.add(holder, light);

    controls.enableDamping = true;
    controls.minDistance = 0.2;
    controls.maxDistance = 20;
    controls.autoRotateSpeed = 2;

    if (mixer && clip) mixer.clipAction(clip).play();

    const resize = () => {
        const width = host.clientWidth || 1;
        const height = host.clientHeight || 1;

        renderer.setSize(width, height);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
    };

    const resetView = () => {
        const half = MathUtils.degToRad(FieldOfView / 2);
        const narrow = Math.min(half, Math.atan(Math.tan(half) * camera.aspect));

        controls.target.set(0, 0, 0);
        camera.position.copy(new Vector3(0.6, 0.45, 1).normalize().multiplyScalar(1.05 / Math.sin(narrow)));
        controls.update();
    };

    resize();
    resetView();

    const observer = new ResizeObserver(resize);

    observer.observe(host);
    renderer.setAnimationLoop((time) => {
        timer.update(time);
        mixer?.update(timer.getDelta());
        controls.update(timer.getDelta());
        renderer.render(scene, camera);
    });

    return {
        setRotating: ({ on }) => {
            controls.autoRotate = on;
        },
        setWireframe: ({ on }) => setWireframe({ object: model.object, on }),
        resetView,
        dispose: () => {
            renderer.setAnimationLoop(null);
            observer.disconnect();
            controls.dispose();
            mixer?.stopAllAction();
            disposeModel({ object: model.object });
            room.dispose();
            environment.dispose();
            renderer.dispose();
            renderer.domElement.remove();
        },
    };
}
