import { Vector2D } from "./vectors.mjs";

export type CanvasControlOptions = {
    name?: string;
    moveable?: boolean;
    animate?: boolean;
    frame_interval?: number;
};
export default class CanvasControlBase {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
    animate: boolean;
    frame_interval: number;
    animation: number | null;
    default_cursor: string;
    tool_status: { tool: string, status: string };
    moveable: boolean;
    grabbing_canvas: boolean;
    size: number;
    origin: Vector2D;
    mouse_x: number;
    mouse_y: number;
    next_id: number;
    next_name: Record<string, number>;
    selected_elements: { selected: number[], hovered: number };
    preview_elements: Record<string, any>;
    name: string;
    _listeners: {
        wheel: (e: WheelEvent) => void;
        mouseleave: (e: MouseEvent) => void;
        mousedown: (e: MouseEvent) => void;
        mousemove: (e: MouseEvent) => void;
        mouseup: () => void;
        resize: () => void;
    }

    constructor(canvas: HTMLCanvasElement, { name= "main", moveable=true, animate=true, frame_interval=10 }: CanvasControlOptions = {}) {
        this.canvas = canvas;
        this.ctx = canvas.getContext("2d")!;
        this.animate = animate;
        this.frame_interval = frame_interval;
        this.animation = null;
        this.default_cursor = "default";
        this.tool_status = { tool: "move", status: "idle"};
        this.moveable = moveable;
        this.grabbing_canvas = false;
        this.size = 1;
        this.origin = new Vector2D(-this.canvas.clientWidth, this.canvas.clientHeight).scale(1 / (2 * this.size));
        this.mouse_x = 0;
        this.mouse_y = 0;
        this.next_id = 0;
        this.next_name = {};
        this.selected_elements = { selected: [], hovered: -1 };
        this.preview_elements = {};
        this.name = name;

        this._listeners = {
            wheel: (e: WheelEvent) => this.handle_wheel(e),
            mouseleave: (e: MouseEvent) => this.handle_mouseleave(e),
            mousedown: (e: MouseEvent) => this.handle_mousedown(e),
            mousemove: (e: MouseEvent) => this.handle_mousemove(e),
            mouseup: () => this.handle_mouseup(),
            resize: () => this.handle_resize(),
        };
    }

    activate() {
        this.setup_listeners();
        this.set_canvas(true);
        this.draw();
    }

    setup_listeners() {
        if (!this.moveable) return;
        this.canvas.addEventListener("wheel", this._listeners.wheel, { passive: true });
        this.canvas.addEventListener("mouseleave", this._listeners.mouseleave);
        this.canvas.addEventListener("mousedown", this._listeners.mousedown);
        window.addEventListener("mousemove", this._listeners.mousemove);
        window.addEventListener("mouseup", this._listeners.mouseup);
        window.addEventListener("resize", this._listeners.resize);
    }

    remove_listeners() {
        if (!this.moveable) return;
        this.canvas.removeEventListener("wheel", this._listeners.wheel);
        this.canvas.removeEventListener("mouseleave", this._listeners.mouseleave);
        this.canvas.removeEventListener("mousedown", this._listeners.mousedown);
        window.removeEventListener("mousemove", this._listeners.mousemove);
        window.removeEventListener("mouseup", this._listeners.mouseup);
        window.removeEventListener("resize", this._listeners.resize);
    }

    mouse_to_canvas(x: number, y: number) {
        const rect = this.canvas.getBoundingClientRect();
        const canvas_point = this.origin.add(new Vector2D(x - rect.left, -(y - rect.top)).scale(1 / this.size));
        return canvas_point;
    }

    handle_wheel(e: WheelEvent) {
        const rect = this.canvas.getBoundingClientRect();
        const scale = e.deltaY > 0 ? 1 / 1.1 : 1.1;
        const canvas_point = new Vector2D(e.clientX - rect.left, -(e.clientY - rect.top)).scale(1 / this.size);
        const origin = this.origin.add(canvas_point).sub(canvas_point.scale(1 / scale));
        this.size *= scale;
        this.origin = origin;
        this.set_canvas();
        this.render_frame();
    }

    handle_mouseleave(e: MouseEvent) {
        this.tool_preview[this.tool_status.tool]?.[this.tool_status.status]?.(e);
    }

    handle_mousedown(e: MouseEvent) {
        this.handle_tool_use(e);
    }

    handle_tool_use(e: MouseEvent) {
        switch (this.tool_status.tool) {
            case "move":
                if (e.which === 1 || e.which === 2) {
                    this.grabbing_canvas = true;
                    this.mouse_x = e.clientX;
                    this.mouse_y = e.clientY;
                }
                break;
            default:
                if (e.which === 2) {
                    this.grabbing_canvas = true;
                    this.mouse_x = e.clientX;
                    this.mouse_y = e.clientY;
                }
        }
    }

    handle_mousemove(e: MouseEvent) {
        if (document.elementFromPoint(e.clientX, e.clientY) === this.canvas) {
            this.canvas.style.cursor = this.default_cursor;
            this.tool_preview[this.tool_status.tool]?.[this.tool_status.status]?.(e);
        }
        if (!this.grabbing_canvas) return;
        this.origin = this.origin.add(new Vector2D(this.mouse_x - e.clientX, -(this.mouse_y - e.clientY)).scale(1 / this.size));
        this.mouse_x = e.clientX;
        this.mouse_y = e.clientY;
        this.set_canvas();
        this.render_frame();
    }

    handle_mouseup() {
        this.grabbing_canvas = false;
    }

    handle_resize() {
        this.set_canvas(true);
        this.render_frame();
    }

    hover_item_from_canvas(e: MouseEvent) {
        // Implement by subclasses.
    }

    tool_preview: any = {
        // Implement by subclasses.
    }

    set_canvas(adjust_size=false) {
        if (adjust_size) {
            this.canvas.height = this.canvas.clientHeight;
            this.canvas.width = this.canvas.clientWidth;
        }
        this.ctx.setTransform(
            this.size, 0, 0, -this.size,
            -this.origin.x * this.size, this.origin.y * this.size
        );
    }

    start_animation() {
        if (!this.animate) return;
        this.stop_animation();
        this.animation = setInterval(() => this.render_frame(), this.frame_interval);
    }

    stop_animation() {
        if (this.animation) {
            clearInterval(this.animation);
            this.animation = null;
        }
    }

    draw() {
        if (this.animate) {
            this.start_animation();
        } else {
            this.render_frame();
        }
    }

    render_frame() {
        // Implemented by subclasses.
    }

    clear() {
        this.ctx.clearRect(...this.origin.to_array(), this.canvas.width / this.size, -this.canvas.height / this.size);
    }

    center_on(coordinates: Vector2D, center_ratio: Vector2D = new Vector2D(0.5, 0.5)) {
        const rect = this.canvas.getBoundingClientRect();
        this.origin = coordinates.sub(new Vector2D(rect.width * center_ratio.x, -rect.height * center_ratio.y).scale(1 / this.size));
        this.set_canvas();
    }

    get_canvas_center(center_ratio: Vector2D = new Vector2D(0.5, 0.5)) {
        const rect = this.canvas.getBoundingClientRect();
        return this.origin.add(new Vector2D(rect.width * center_ratio.x, -rect.height * center_ratio.y).scale(1 / this.size));
    }

    // Choose the largest size that fits the bounding box in the canvas, and center the bounding box in the canvas.
    // Tips: Use Vector2D.get_bounding_box to get the bounding box of the points.
    set_bounding_box(box: { min: Vector2D; max: Vector2D }, padding_ratio=0) {
        const rect = this.canvas.getBoundingClientRect();
        const box_size = box.max.sub(box.min); // Width and height of the bounding box as a Vector2D
        this.size = Math.min(rect.width / box_size.x, rect.height / box_size.y);
        this.size *= 1 - padding_ratio;
        this.origin = box.max.add(box.min).scale(0.5).add(new Vector2D(-rect.width, rect.height).scale(0.5 / this.size));
        this.set_canvas();
    }

    destroy() {
        this.stop_animation();
        this.remove_listeners();
    }
}