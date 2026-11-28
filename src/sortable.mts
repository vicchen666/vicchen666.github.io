import $ from "jquery";

type SortableCallbacks = {
    drag_start?: ((e: MouseEvent, ghost: JQuery<HTMLElement>) => void) | undefined;
    drag_over?: ((e: MouseEvent, ghost: JQuery<HTMLElement>) => void) | undefined;
    drag_end?: ((e: MouseEvent, ghost: JQuery<HTMLElement>) => void) | undefined;
};

const sortable_instances = new WeakMap();

export default function sortable(list: HTMLElement, enable: boolean = true, { drag_start, drag_over, drag_end }: SortableCallbacks = {}) {
    if (enable) {
        if (sortable_instances.has(list)) return;

        const items = $(list).children().toArray();
        const item_listeners = new Map();

        items.forEach(item => {
            const on_mouse_down = (e: MouseEvent) => {
                e.preventDefault();
                start_drag(e, item, list, { drag_start, drag_over, drag_end });
            };

            item.classList.add("sortable-item");
            item.addEventListener("mousedown", on_mouse_down);

            item_listeners.set(item, { on_mouse_down });
        });

        list.classList.add("sortable-container");
        sortable_instances.set(list, { items, item_listeners });
    } else {
        const instance = sortable_instances.get(list);
        if (!instance) return;

        list.classList.remove("sortable-container");

        for (const [item, listeners] of instance.item_listeners) {
            item.classList.remove("sortable-item", "sortable-dragging");
            item.removeEventListener("mousedown", listeners.on_mouse_down);
        }

        sortable_instances.delete(list);
    }
}

function start_drag(e: MouseEvent, item: HTMLElement, list: HTMLElement, { drag_start, drag_over, drag_end }: SortableCallbacks) {
    const rect = item.getBoundingClientRect();
    const offsetX = e.clientX - rect.left;
    const offsetY = e.clientY - rect.top;

    const ghost = $(item).clone();
    ghost.css({
        position: "fixed",
        "z-index": "1000",
        opacity: "0.5",
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        left: `${e.clientX - offsetX}px`,
        top: `${e.clientY - offsetY}px`
    }).removeClass("sortable-item").addClass("sortable-ghost");
    $(list).prepend(ghost);

    item.classList.add("sortable-dragging");
    

    if (typeof drag_start === "function") drag_start(e, ghost);

    const on_mouse_move = (e: MouseEvent) => {
        ghost.css({
            left: `${e.clientX - offsetX}px`,
            top: `${e.clientY - offsetY}px`
        });

        ghost.css("pointer-events", "none");
        const pointed_element = document.elementFromPoint(e.clientX, e.clientY);
        ghost.css("pointer-events", "auto");
        const swap_item = pointed_element?.closest(".sortable-item");

        if (
            swap_item &&
            swap_item !== item &&
            swap_item.parentElement === list
        ) {
            list.insertBefore(
                item,
                swap_item === item.nextSibling ? swap_item.nextSibling : swap_item
            );
            if (typeof drag_over === "function") drag_over(e, ghost);
        }
    };

    const on_mouse_up = (e: MouseEvent) => {
        document.removeEventListener("mousemove", on_mouse_move);
        document.removeEventListener("mouseup", on_mouse_up);

        ghost.remove();
        item.classList.remove("sortable-dragging");

        if (typeof drag_end === "function") drag_end(e, ghost);
    };

    document.addEventListener("mousemove", on_mouse_move);
    document.addEventListener("mouseup", on_mouse_up);
}