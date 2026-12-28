package com.angel.payload.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalTime;
import java.util.List;

@Data
public class SalonDTO {
    @JsonFormat(shape = JsonFormat.Shape.STRING)
    private Long id;
    @NotBlank(message = "Salon name is required")
    private String name;
    private List<String> images;
    @NotBlank(message = "Address is required")
    private String address;
    @NotBlank(message = "Phone number is required")
    @JsonProperty("phoneNumber")
    @JsonAlias({"phoneNumber", "phone", "phoneNo"})
    private String phoneNo;
    private String email;
    @NotBlank(message = "City is required")
    private String city;
    private Long ownerId;
    @NotNull(message = "Opening time is required")
    private LocalTime openTime;
    @NotNull(message = "Closing time is required")
    private LocalTime closeTime;
}
