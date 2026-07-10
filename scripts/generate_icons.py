import os
import sys

# Ensure pillow is installed
try:
    from PIL import Image, ImageDraw
except ImportError:
    print("Pillow not found. Installing pillow...")
    import subprocess
    subprocess.check_call([sys.executable, "-m", "pip", "install", "pillow"])
    from PIL import Image, ImageDraw

def create_storage_icon(size, path):
    # Create an image with transparent background
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    # Scale dimensions based on size
    pad = max(1, int(size * 0.1))
    w = size - 2 * pad
    h = size - 2 * pad
    
    # Primary theme colors:
    # Main drawer/cabinet color: Sleek slate grey/blue #2C3E50
    # Accent color: Glowing electric cyan #00D2FF
    # Top/drawer highlights: #34495E
    
    # Draw a 3-layer database / storage rack
    layer_h = int(h / 3.2)
    gap = int(size * 0.05)
    if gap < 1:
        gap = 1
        
    for i in range(3):
        top_y = pad + i * (layer_h + gap)
        bot_y = top_y + layer_h
        
        # Round rect or drawer box
        # For simplicity, draw rectangle
        draw.rounded_rectangle(
            [pad, top_y, pad + w, bot_y],
            radius=max(2, int(size * 0.08)),
            fill=(44, 62, 80, 255),  # Slate #2C3E50
            outline=(52, 73, 94, 255),
            width=max(1, int(size * 0.03))
        )
        
        # Drawer handle (glowing cyan line in center)
        handle_w = int(w * 0.4)
        handle_h = max(1, int(layer_h * 0.15))
        hx1 = pad + (w - handle_w) // 2
        hy1 = top_y + (layer_h - handle_h) // 2
        hx2 = hx1 + handle_w
        hy2 = hy1 + handle_h
        
        draw.rounded_rectangle(
            [hx1, hy1, hx2, hy2],
            radius=max(1, int(size * 0.03)),
            fill=(0, 210, 255, 255),  # Cyan #00D2FF
        )
        
        # Draw a little status dot (light green or blue) on left of handle
        dot_r = max(1, int(size * 0.03))
        dot_x = pad + int(w * 0.15)
        dot_y = top_y + layer_h // 2
        draw.ellipse(
            [dot_x - dot_r, dot_y - dot_r, dot_x + dot_r, dot_y + dot_r],
            fill=(46, 204, 113, 255) if i != 1 else (241, 196, 15, 255) # Green, Yellow, Green
        )

    # Save to path
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, "PNG")
    print(f"Generated icon: {path} ({size}x{size})")

if __name__ == "__main__":
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    icon_dir = os.path.join(base_dir, "src", "icons")
    
    create_storage_icon(16, os.path.join(icon_dir, "icon16.png"))
    create_storage_icon(48, os.path.join(icon_dir, "icon48.png"))
    create_storage_icon(128, os.path.join(icon_dir, "icon128.png"))
    print("All icons generated successfully.")
