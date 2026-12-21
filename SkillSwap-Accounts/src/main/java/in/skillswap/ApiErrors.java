package in.skillswap;

import java.util.Map;
import org.springframework.http.*;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice
class ApiErrors {
    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<Map<String,String>> business(ResponseStatusException ex) {
        String text = ex.getReason() == null ? "Request rejected." : ex.getReason();
        return ResponseEntity.status(ex.getStatusCode()).body(Map.of("message",text));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    Map<String,String> invalid(MethodArgumentNotValidException ex) {
        String field = ex.getBindingResult().getFieldErrors().getFirst().getField();
        String text = switch (field) {
            case "name" -> "Enter your name using 1 to 42 characters.";
            case "email" -> "Enter a valid email address.";
            default -> "Use at least 12 characters and at most 72 UTF-8 bytes.";
        };
        return Map.of("message", text);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    Map<String,String> malformed() {
        return Map.of("message","Check your request fields.");
    }
}
