package com.angel.exception;

import com.angel.payload.response.ExceptionResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.stream.Collectors;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ExceptionResponse> handleResponseStatusException(ResponseStatusException ex, WebRequest req) {
        String msg = ex.getReason() != null ? ex.getReason() : ex.getMessage();
        return new ResponseEntity<>(new ExceptionResponse(msg, req.getDescription(false), LocalDateTime.now()), ex.getStatusCode());
    }

    @ExceptionHandler(UserException.class)
    public ResponseEntity<ExceptionResponse> handleUserException(UserException ex, WebRequest req) {
        String msg = ex.getMessage() != null ? ex.getMessage() : "User error";
        HttpStatus status = msg.toLowerCase().contains("permission") ? HttpStatus.FORBIDDEN
                : (msg.toLowerCase().contains("token") ? HttpStatus.UNAUTHORIZED : HttpStatus.BAD_REQUEST);
        return new ResponseEntity<>(new ExceptionResponse(msg, req.getDescription(false), LocalDateTime.now()), status);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ExceptionResponse> handleValidationException(MethodArgumentNotValidException ex, WebRequest req) {
        String msg = ex.getBindingResult().getFieldErrors().stream()
                .map(err -> err.getField() + ": " + err.getDefaultMessage())
                .collect(Collectors.joining(", "));
        return new ResponseEntity<>(new ExceptionResponse(msg, req.getDescription(false), LocalDateTime.now()), HttpStatus.BAD_REQUEST);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ExceptionResponse> handleAllExceptions(Exception ex, WebRequest req) {
        ExceptionResponse response = new ExceptionResponse(
                ex.getMessage(),
                req.getDescription(false), LocalDateTime.now()
        );
        return new ResponseEntity<>(response, HttpStatus.INTERNAL_SERVER_ERROR);
    }
}
