import zlib
import struct

def generate_barcode_png(text: str) -> bytes:
    # A simple, pure-Python barcode PNG generator (grayscale, 8-bit)
    # Generates a simple Code 39-like barcode pattern based on hash of text
    width = 200
    height = 50
    
    # Generate bar pattern (0 for black, 1 for white)
    # We use a stable hash of the text to make it look unique but consistent
    h = hash(text)
    bars = []
    # Quiet zone (left)
    bars.extend([1] * 10)
    # Start character
    bars.extend([0, 1, 0, 0, 1, 0, 1, 1, 0])
    
    # Generate content bars
    for i, char in enumerate(text[:10]):
        val = ord(char) + i
        # Simple bit pattern
        for bit in range(8):
            bars.append((val >> bit) & 1)
            # Add a white space between bars
            bars.append(1)
            
    # End character & quiet zone (right)
    bars.extend([0, 1, 0, 0, 1, 0, 1, 1, 0])
    bars.extend([1] * (width - len(bars)))
    # Clip to width
    bars = bars[:width]
    
    # Create pixel data
    # Grayscale: 1 byte per pixel. 0 = black, 255 = white.
    # Each row must start with a filter byte (0 = None).
    img_data = bytearray()
    for y in range(height):
        img_data.append(0) # Filter type None
        for x in range(width):
            pixel_value = 255 if bars[x] == 1 else 0
            img_data.append(pixel_value)
            
    # Compress pixel data
    compressed_data = zlib.compress(img_data)
    
    # Helper to pack chunks
    def make_chunk(tag: bytes, data: bytes) -> bytes:
        length = struct.pack(">I", len(data))
        crc = struct.pack(">I", zlib.crc32(tag + data))
        return length + tag + data + crc
        
    # Signature
    png = b"\x89PNG\r\n\x1a\n"
    # IHDR chunk
    # Width (4 bytes), Height (4 bytes), Bit depth (1 byte: 8), Color type (1 byte: 0 grayscale),
    # Compression (1 byte: 0), Filter (1 byte: 0), Interlace (1 byte: 0)
    ihdr_data = struct.pack(">IIBBBBB", width, height, 8, 0, 0, 0, 0)
    png += make_chunk(b"IHDR", ihdr_data)
    # IDAT chunk
    png += make_chunk(b"IDAT", compressed_data)
    # IEND chunk
    png += make_chunk(b"IEND", b"")
    
    return png
